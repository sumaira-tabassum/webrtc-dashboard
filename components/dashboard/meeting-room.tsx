"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Mic, MicOff, PhoneOff, Video, VideoOff } from "lucide-react";

import RemoteVideo from "@/components/remote-video";
import { createPeerConnection } from "@/lib/webrtc";
import { MeetingSignaling, type ParticipantMeta } from "@/lib/signaling";

import Dock from "../Dock";

type PendingOffer = {
  offer: RTCSessionDescriptionInit;
  from: string;
  to: string;
};

type Props = {
  meetingId: string;
  signaling: MeetingSignaling;
  onLeave: () => void;
  currentParticipantName?: string;
  isGuest?: boolean;
  onMeetingStateChange?: (inMeeting: boolean) => void;

  fullHeight?: boolean;
};

export default function MeetingRoom({
  meetingId,
  signaling,
  onLeave,
  currentParticipantName = "You",
  isGuest = false,
  onMeetingStateChange,
  fullHeight = false,
}: Props) {
  const [seconds, setSeconds] = useState(0);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const participantsRef = useRef<ParticipantMeta[]>([]);

  const peersRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const remoteStreamsRef = useRef<Map<string, MediaStream>>(new Map());

  const [remoteStreams, setRemoteStreams] = useState<Map<string, MediaStream>>(
    new Map()
  );

  const [participantNames, setParticipantNames] = useState<Map<string, string>>(
    new Map()
  );

  const negotiationLockRef = useRef<Set<string>>(new Set());
  const isReadyRef = useRef(false);
  const pendingOfferRef = useRef<PendingOffer[]>([]);
  const iceQueueRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());

  useEffect(() => {
    const update = () => {
      setIsMobile(window.innerWidth < 640);
    };

    update();

    window.addEventListener("resize", update);

    return () => window.removeEventListener("resize", update);
  }, []);

  useEffect(() => {
    onMeetingStateChange?.(true);

    return () => {
      onMeetingStateChange?.(false);
    };
  }, [onMeetingStateChange]);

  useEffect(() => {
    let cancelled = false;

    const flushIceQueue = async (peerId: string) => {
      const pc = peersRef.current.get(peerId);
      if (!pc?.remoteDescription) return;

      const queue = iceQueueRef.current.get(peerId) || [];

      while (queue.length > 0) {
        const candidate = queue.shift();

        if (candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(candidate));
        }
      }

      iceQueueRef.current.set(peerId, queue);
    };

    const canNegotiate = (peerId: string) => {
      const key = [signaling.odId, peerId].sort().join("-");
      return !negotiationLockRef.current.has(key);
    };

    const markNegotiated = (peerId: string) => {
      const key = [signaling.odId, peerId].sort().join("-");
      negotiationLockRef.current.add(key);
    };

    const shouldInitiate = (peerId: string) => {
      return signaling.odId < peerId;
    };

    const initiateOffer = async (peerId: string) => {
      if (!canNegotiate(peerId)) return;

      markNegotiated(peerId);

      const pc = peersRef.current.get(peerId);
      if (!pc) return;

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      signaling.sendOffer(peerId, offer);
    };

    const removePeer = (peerId: string) => {
      const pc = peersRef.current.get(peerId);

      pc?.close();

      peersRef.current.delete(peerId);
      remoteStreamsRef.current.delete(peerId);
      iceQueueRef.current.delete(peerId);

      const key = [signaling.odId, peerId].sort().join("-");
      negotiationLockRef.current.delete(key);

      setRemoteStreams(new Map(remoteStreamsRef.current));
    };

    const createOrGetPeer = (peerId: string) => {
      const existing = peersRef.current.get(peerId);
      if (existing) return existing;

      const stream = streamRef.current;

      if (!stream) {
        console.warn("Skipping peer creation because local stream is not ready");
        return null;
      }

      const pc = createPeerConnection(stream);

      pc.ontrack = (event) => {
        const stream = event.streams[0] ?? new MediaStream([event.track]);

        remoteStreamsRef.current.set(peerId, stream);
        setRemoteStreams(new Map(remoteStreamsRef.current));

        event.track.onended = () => {
          remoteStreamsRef.current.delete(peerId);
          setRemoteStreams(new Map(remoteStreamsRef.current));
        };
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          signaling.sendIceCandidate(peerId, event.candidate);
        }
      };

      pc.onconnectionstatechange = () => {
        // "disconnected" is often temporary and recovers on its own, so only
        // drop the peer once the connection has really failed or closed.
        if (
          pc.connectionState === "failed" ||
          pc.connectionState === "closed"
        ) {
          removePeer(peerId);
        }
      };

      peersRef.current.set(peerId, pc);

      if (shouldInitiate(peerId)) {
        void initiateOffer(peerId);
      }

      return pc;
    };

    const handleParticipants = (participants: ParticipantMeta[]) => {
      const others = participants.filter(
        (participant) => participant.odId !== signaling.odId
      );

      const nextNames = new Map<string, string>();

      for (const participant of participants) {
        nextNames.set(participant.odId, participant.displayName);
      }

      setParticipantNames(nextNames);

      const otherIds = others.map((participant) => participant.odId);
      const existingPeerIds = Array.from(peersRef.current.keys());

      for (const peerId of existingPeerIds) {
        if (!otherIds.includes(peerId)) {
          removePeer(peerId);
        }
      }

      setRemoteStreams(new Map(remoteStreamsRef.current));
      participantsRef.current = others;

      for (const participant of others) {
        if (peersRef.current.has(participant.odId)) continue;
        createOrGetPeer(participant.odId);
      }
    };

    const handleOffer = async (data: PendingOffer) => {
      if (!isReadyRef.current) {
        pendingOfferRef.current.push(data);
        return;
      }

      const fromPeerId = data.from;

      if (!canNegotiate(fromPeerId)) return;

      markNegotiated(fromPeerId);

      const pc = createOrGetPeer(fromPeerId);
      if (!pc) return;

      await pc.setRemoteDescription(new RTCSessionDescription(data.offer));
      await flushIceQueue(fromPeerId);

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      signaling.sendAnswer(fromPeerId, answer);
    };

    const handleAnswer = async (data: {
      answer: RTCSessionDescriptionInit;
      from: string;
    }) => {
      const pc = peersRef.current.get(data.from);
      if (!pc) return;

      await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
      await flushIceQueue(data.from);
    };

    const handleIce = async ({
      candidate,
      from,
    }: {
      candidate: RTCIceCandidateInit;
      from: string;
    }) => {
      const queue = iceQueueRef.current.get(from) || [];

      queue.push(candidate);
      iceQueueRef.current.set(from, queue);

      const pc = peersRef.current.get(from);
      if (!pc) return;

      if (pc.remoteDescription) {
        await flushIceQueue(from);
      }
    };

    const onCameraReady = () => {
      isReadyRef.current = true;

      for (const participant of participantsRef.current) {
        if (!peersRef.current.has(participant.odId)) {
          createOrGetPeer(participant.odId);
        }
      }

      if (pendingOfferRef.current.length > 0) {
        const offers = [...pendingOfferRef.current];

        pendingOfferRef.current = [];

        for (const offerData of offers) {
          void handleOffer(offerData);
        }
      }
    };

    async function startCamera() {
      if (streamRef.current) {
        onCameraReady();
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        streamRef.current = stream;
        setLocalStream(stream);

        onCameraReady();
      } catch (err) {
        console.error("Camera error:", err);
      }
    }

    signaling.setHandlers({
      onOffer: handleOffer,
      onAnswer: handleAnswer,
      onIce: handleIce,
      onParticipants: handleParticipants,
    });

    void startCamera();
    signaling.syncRoomUsers();

    return () => {
      cancelled = true;

      signaling.setHandlers({});

      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;

      peersRef.current.forEach((pc) => pc.close());
      peersRef.current.clear();

      remoteStreamsRef.current.clear();
      setRemoteStreams(new Map());

      participantsRef.current = [];
      participantNames.clear();

      negotiationLockRef.current.clear();

      isReadyRef.current = false;
      pendingOfferRef.current = [];
      iceQueueRef.current.clear();
    };
  }, [meetingId, signaling]);

  const handleLeave = () => {
    onLeave();
  };

  const toggleAudio = () => {
    const stream = streamRef.current;
    if (!stream) return;

    const audioTrack = stream.getAudioTracks()[0];
    if (!audioTrack) return;

    audioTrack.enabled = !audioTrack.enabled;
    setIsAudioMuted(!audioTrack.enabled);
  };

  const toggleVideo = () => {
    const stream = streamRef.current;
    if (!stream) return;

    const videoTrack = stream.getVideoTracks()[0];
    if (!videoTrack) return;

    videoTrack.enabled = !videoTrack.enabled;
    setIsVideoMuted(!videoTrack.enabled);
  };

  const copyMeetingId = async () => {
    try {
      await navigator.clipboard.writeText(meetingId);
      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 1500);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setSeconds((value) => value + 1);
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;

  const remoteParticipants = Array.from(remoteStreams.entries());

  const allParticipants = [
    ...(localStream
      ? [
          {
            peerId: signaling.odId,
            name: currentParticipantName,
            stream: localStream,
            muted: true,
          },
        ]
      : []),

    ...remoteParticipants.map(([peerId, stream]) => ({
      peerId,
      name: participantNames.get(peerId) ?? "Participant",
      stream,
      muted: false,
    })),
  ];

  const participantCount = allParticipants.length;

  const desktopLayouts: Record<number, number> = {
    1: 1,
    2: 2,
    3: 3,
    4: 4,
    5: 5,
    6: 3,
  };

  const mobileLayouts: Record<number, number> = {
    1: 1,
    2: 1,
    3: 1,
    4: 2,
    5: 2,
    6: 2,
  };

  const cols = isMobile
    ? mobileLayouts[participantCount] ?? 2
    : desktopLayouts[participantCount] ?? 3;

  const dockItems = [
  {
    icon: isAudioMuted ? <MicOff size={20} /> : <Mic size={20} />,
    label: "Mute",
    onClick: toggleAudio,
    className: isAudioMuted
      ? "border-red-500 bg-red-500 text-white"
      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20",
  },
  {
    icon: isVideoMuted ? <VideoOff size={20} /> : <Video size={20} />,
    label: "Video",
    onClick: toggleVideo,
    className: isVideoMuted
      ? "border-red-500 bg-red-500 text-white"
      : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-white/10 dark:bg-white/10 dark:text-white dark:hover:bg-white/20",
  },
  {
    icon: <PhoneOff size={20} />,
    label: "End",
    onClick: handleLeave,
    className:
      "border-red-600 bg-red-600 text-white shadow-red-600/30 hover:bg-red-700",
  },
];

  return (
    <div
  className={`group relative w-full ${
    fullHeight ? "min-h-[100dvh]" : "min-h-[calc(100dvh-5rem)]"
  } bg-[#f1eefb] overflow-hidden text-gray-900 dark:bg-[#0c0d12] dark:text-white`}
>
      <header
        className="
          absolute top-0 left-0 z-50
          flex w-full flex-col gap-3
          border-b border-gray-200/70 dark:border-white/10
          bg-white/70 dark:bg-white/10
          px-4 py-3
          backdrop-blur-md
          sm:flex-row
          sm:items-center
          sm:justify-between
          sm:px-6
          opacity-100
          md:opacity-0
          transition-opacity
          duration-300
          md:group-hover:opacity-100
        "
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-white/60">
          <span className="text-gray-600 text-sm font-medium dark:text-white/70">
            ID:{" "}
            <span className="font-mono text-gray-600 break-all text-xs sm:text-sm dark:text-white/70">
              {meetingId}
            </span>
          </span>

          {!isGuest && (
            <button
              onClick={copyMeetingId}
              className="ml-1 flex items-center justify-center w-6 h-6 rounded-md bg-gray-900/5 hover:bg-gray-900/10 transition-all dark:bg-white/10 dark:hover:bg-white/20"
              title="Copy meeting ID"
            >
              {copied ? (
                <Check size={14} className="text-gray-600 dark:text-white/70" />
              ) : (
                <Copy size={14} className="text-gray-600 dark:text-white/70" />
              )}
            </button>
          )}
        </div>

        <div className="px-4 py-2 bg-white/80 rounded-lg border border-gray-200 text-sm text-gray-600 font-mono dark:bg-white/10 dark:border-white/10 dark:text-white/70">
          {String(mins).padStart(2, "0")}:
          {String(secs).padStart(2, "0")}
        </div>
      </header>

      <div className="absolute inset-0 p-2 pt-20 pb-24 sm:p-4 sm:pt-18 sm:pb-18">
        <div
          className="grid h-full w-full gap-4"
          style={{
            gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          }}
        >
          {allParticipants.map(({ peerId, name, stream, muted }) => (
            <RemoteVideo
              key={peerId}
              name={name}
              stream={stream}
              muted={muted}
            />
          ))}
        </div>
      </div>

  <nav
  className="
    absolute
    bottom-4
    left-1/2
    z-50
    -translate-x-1/2
    max-w-[95vw]
    sm:bottom-8
    opacity-100
    md:opacity-0
    transition-opacity
    duration-300
    md:group-hover:opacity-100
  "
>
        <Dock
  items={dockItems}
  panelHeight={64}
  baseItemSize={48}
  magnification={64}
/>
      </nav>
    </div>
  );
}