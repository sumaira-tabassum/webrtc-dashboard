"use client";

import { Suspense, useContext, useEffect, useRef, useState } from "react";
import { ChevronDown, LogIn, Video, Zap, Check } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { MeetingContext } from "@/app/(dashboard)/layout";
import CreateMeetingModal from "@/components/dashboard/create-meeting-modal";
import InstantMeetingModal from "@/components/dashboard/instant-meeting-modal";
import JoinMeetingModal from "@/components/dashboard/join-meeting-modal";
import MeetingRoom from "@/components/dashboard/meeting-room";
import { Button } from "@/components/ui/button";
import { MeetingSignaling } from "@/lib/signaling";
import { supabaseClient } from "@/lib/supabase/client";

import MeetingsTable, {
  type Meeting,
} from "@/components/dashboard/meetings-table";

type CurrentUser = {
  id: string;
  displayName: string;
};

type InstantMeetingResponse = {
  meeting: Meeting;
  roomId: string;
  guestUrl: string;
};

function MeetPageContent() {
  const { setInMeeting } = useContext(MeetingContext);

  const [createOpen, setCreateOpen] = useState(false);
  const [instantOpen, setInstantOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [guestLinkCopied, setGuestLinkCopied] = useState(false);
  const [meetings, setMeetings] = useState<Meeting[]>([]);

  const [activeMeetingId, setActiveMeetingId] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [guestUrl, setGuestUrl] = useState<string | null>(null);
  const [isInstantMeeting, setIsInstantMeeting] = useState(false);

  const signalingRef = useRef<MeetingSignaling | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const router = useRouter();
  const searchParams = useSearchParams();

  useEffect(() => {
    const loadCurrentUser = async () => {
      const {
        data: { user },
      } = await supabaseClient.auth.getUser();

      if (!user) return;

      const { data: profile } = await supabaseClient
        .from("profiles")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle();

      setCurrentUser({
        id: user.id,
        displayName: profile?.full_name ?? user.email ?? "User",
      });
    };

    void loadCurrentUser();
  }, []);

  useEffect(() => {
  const fetchMeetings = async () => {
    const response = await fetch("/api/meetings", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      console.log("FETCH MEETINGS ERROR:", data.error);
      return;
    }

    setMeetings(data);
  };

  void fetchMeetings();
}, []);

  useEffect(() => {
    if (!menuOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (!menuRef.current) return;

      if (!menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  const createUserSignaling = () => {
    return new MeetingSignaling({
      displayName: currentUser?.displayName ?? "User",
      participantType: "user",
      userId: currentUser?.id,
    });
  };

  useEffect(() => {
    const joinId = searchParams.get("join");

    if (joinId) {
      void joinRegisteredMeeting(joinId);
      router.replace("/meet");
    }
  }, [searchParams, router]);

 const startRegisteredMeeting = async (meetingId: string) => {
  try {
    const response = await fetch("/api/meetings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        room_id: meetingId,
        title: "Meeting",
      }),
    });

    const createdMeeting = await response.json();

    if (!response.ok) {
      console.log("CREATE MEETING ERROR:", createdMeeting.error);
      alert(createdMeeting.error || "Failed to create meeting. Please try again.");
      return;
    }

    const signaling = createUserSignaling();

    await signaling.createRoom(meetingId);

    signalingRef.current = signaling;

    setMeetings((prev) => [createdMeeting, ...prev]);
    setGuestUrl(null);
    setIsInstantMeeting(false);
    setActiveMeetingId(meetingId);
    setCreateOpen(false);
  } catch (err) {
    console.error("Failed to create registered meeting:", err);
    alert("Failed to start meeting. Please try again.");
  }
};

  const startInstantMeeting = async () => {
    try {
      const response = await fetch("/api/meetings/instant", {
        method: "POST",
      });

      const payload = (await response.json()) as
        | InstantMeetingResponse
        | { error?: string };
      
      // payload.error??
      if (!response.ok || !("roomId" in payload)) {
        alert("Failed to create instant meeting");
        return;
      }

      const signaling = createUserSignaling();

      await signaling.createRoom(payload.roomId);

      signalingRef.current = signaling;

      setGuestUrl(payload.guestUrl);
      setIsInstantMeeting(true);
      setActiveMeetingId(payload.roomId);
      setInstantOpen(false);
      setMeetings((prev) => [payload.meeting, ...prev]);
    } catch (err) {
      console.error("Failed to create instant meeting:", err);
      alert("Failed to start instant meeting. Please try again.");
    }
  };

  const joinRegisteredMeeting = async (meetingId: string) => {
    setJoining(true);

    try {
      const signaling = createUserSignaling();
      const res = await signaling.joinRoom(meetingId);

      if (!res.ok) {
        alert(res.error ?? "Could not join meeting");
        return;
      }

      signalingRef.current = signaling;

      setGuestUrl(null);
      setIsInstantMeeting(false);
      setActiveMeetingId(meetingId);
      setJoinOpen(false);
    } catch (err) {
      console.error("Failed to join registered meeting:", err);
      alert("Failed to join meeting. Please try again.");
    } finally {
      setJoining(false);
    }
  };

  const handleLeave = () => {
    void signalingRef.current?.leave();

    signalingRef.current = null;

    setActiveMeetingId(null);
    setGuestUrl(null);
    setIsInstantMeeting(false);
  };

  useEffect(() => {
    return () => {
      void signalingRef.current?.leave();
    };
  }, []);

const copyGuestUrl = async () => {
  if (!guestUrl) return;

  try {
    await navigator.clipboard.writeText(guestUrl);

    setGuestLinkCopied(true);

    setTimeout(() => {
      setGuestLinkCopied(false);
    }, 2000);
  } catch (err) {
    console.error("Failed to copy guest link:", err);
  }
};

  if (activeMeetingId && signalingRef.current) {
    return (
      <div className="relative w-full min-h-[calc(100dvh-5rem)] flex flex-col bg-[#f1eefb] text-gray-900 dark:bg-black dark:text-white">
        {isInstantMeeting && guestUrl && (
          <button
            onClick={copyGuestUrl}
            className="
              absolute right-8 top-4 z-[60] sm:right-36
              rounded-lg
              bg-white/80 dark:bg-white/10
              border border-gray-200 dark:border-white/10
              px-4 py-2
              text-sm font-medium
              text-gray-700 dark:text-white
              backdrop-blur-md
              transition
              hover:bg-white dark:hover:bg-white/20
            "
          >
            Copy guest link
          </button>
        )}

        <MeetingRoom
          meetingId={activeMeetingId}
          signaling={signalingRef.current}
          onLeave={handleLeave}
          currentParticipantName={currentUser?.displayName ?? "You"}
          onMeetingStateChange={setInMeeting}
        />

        <div
  className={`
    fixed bottom-10 left-1/2 -translate-x-1/2 z-[100]
    transition-all duration-500
    ${
      guestLinkCopied
        ? "opacity-100 translate-y-0"
        : "opacity-0 translate-y-10 pointer-events-none"
    }
  `}
>
  <div
    className="
      px-6 py-3
      rounded-full
      bg-white/70
      dark:bg-[#19172b]/90
      backdrop-blur-xl
      border border-white/30
      dark:border-white/10
      shadow-lg
      flex items-center gap-2
    "
  >
    <Check className="text-green-500" size={18} />

    <span className="text-sm text-[#131b2e] dark:text-white">
      Guest link copied
    </span>
  </div>
</div>
      </div>
    );
  }

  return (
    <div className="space-y-8 px-4 py-4 sm:px-6">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h2 className="my-6 text-2xl font-bold text-gray-900 sm:text-3xl dark:text-white">
            Meetings
          </h2>

          <p className="mt-1 text-sm text-gray-500 sm:text-base dark:text-white/55">
            Create, join and manage video conferences.
          </p>
        </div>

        <div className="flex w-full flex-col gap-3 sm:flex-row lg:w-auto">
          <Button
            variant="outline"
            className="w-full sm:w-auto flex items-center justify-center gap-2 rounded-xl px-5 py-6 font-semibold"
            onClick={() => setJoinOpen(true)}
            disabled={joining}
          >
            <LogIn size={20} />
            Join Meeting
          </Button>

          <div ref={menuRef} className="relative w-full sm:w-auto">
            <Button
              className="w-full sm:w-auto flex items-center justify-center gap-3 rounded-xl bg-primary px-5 py-6 font-semibold text-white shadow-md"
              onClick={() => setMenuOpen((value) => !value)}
            >
              <Video size={20} />
              New Meeting
              <ChevronDown size={18} />
            </Button>

            {menuOpen && (
              <div
                className="
                  absolute right-0 z-30 mt-2 w-full min-w-[260px]
                  overflow-hidden rounded-2xl border border-white/60
                  bg-white/95 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-[#19172b]/95
                "
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setInstantOpen(true);
                  }}
                  className="
                    flex w-full items-start gap-3 px-4 py-4 text-left
                    transition hover:bg-indigo-50 dark:hover:bg-white/10
                  "
                >
                  <Zap className="mt-0.5 text-primary" size={20} />

                  <span>
                    <span className="block text-sm font-semibold text-gray-900 dark:text-white">
                      Start instant meeting
                    </span>

                    <span className="mt-1 block text-xs leading-5 text-gray-500 dark:text-white/55">
                      Creates a guest link for people without accounts.
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setCreateOpen(true);
                  }}
                  className="
                    flex w-full items-start gap-3 border-t border-gray-100 px-4 py-4 text-left
                    transition hover:bg-indigo-50 dark:border-white/10 dark:hover:bg-white/10
                  "
                >
                  <Video className="mt-0.5 text-primary" size={20} />

                  <span>
                    <span className="block text-sm font-semibold text-gray-900 dark:text-white">
                      Create meeting
                    </span>

                    <span className="mt-1 block text-xs leading-5 text-gray-500 dark:text-white/55">
                      For registered dashboard users only.
                    </span>
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      <MeetingsTable
  meetings={meetings}
  onJoinMeeting={joinRegisteredMeeting}
/>

      <InstantMeetingModal
        open={instantOpen}
        onOpenChange={setInstantOpen}
        onStartInstantMeeting={startInstantMeeting}
      />

      <CreateMeetingModal
        open={createOpen}
        onOpenChange={setCreateOpen}
        onStartMeeting={startRegisteredMeeting}
      />

      <JoinMeetingModal
        open={joinOpen}
        onOpenChange={setJoinOpen}
        onJoin={joinRegisteredMeeting}
      />
    </div>
  );
}

export default function MeetPage() {
  return (
    <Suspense fallback={<div>Loading...</div>}>
      <MeetPageContent />
    </Suspense>
  );
}
