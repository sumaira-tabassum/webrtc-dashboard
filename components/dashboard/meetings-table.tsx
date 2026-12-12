"use client";

import { CalendarDays, Link2, LogIn, Video } from "lucide-react";
import { Button } from "@/components/ui/button";

export type Meeting = {
  id: string;
  room_id: string;
  title: string | null;
  host_name: string | null;
  status: string | null;
  guest_access_enabled: boolean | null;
  created_at: string;
  expires_at: string | null;
};

type Props = {
  meetings: Meeting[];
  onJoinMeeting: (meetingId: string) => void;
};

function formatDate(value: string | null) {
  if (!value) return "No date";

  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export default function MeetingsTable({ meetings, onJoinMeeting }: Props) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/40 bg-white/70 shadow-xl backdrop-blur-xl dark:border-white/10 dark:bg-white/10">
      <div className="border-b border-white/20 bg-white/20 p-4 dark:border-white/10 dark:bg-white/5">
        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
          Recent meetings
        </h3>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[800px] border-collapse text-left">
          <thead>
            <tr className="border-b text-xs uppercase tracking-widest text-gray-500 dark:border-white/10 dark:text-white/45">
              <th className="px-6 py-4">Meeting</th>
              <th className="px-6 py-4">Host</th>
              <th className="px-6 py-4">Access</th>
              {/* <th className="px-6 py-4">Status</th> */}
              <th className="px-6 py-4">Created</th>
              <th className="px-6 py-4 text-right">Action</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-gray-100 dark:divide-white/10">
            {meetings.map((meeting) => (
              <tr
                key={meeting.id}
                className="group transition hover:bg-white/50 dark:hover:bg-white/10"
              >
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary text-white">
                      <Video size={18} />
                    </div>

                    <div className="min-w-0">
                      <p className="font-medium text-gray-900 dark:text-white">
                        {meeting.title || "Meeting"}
                      </p>

                      <p className="truncate text-sm text-gray-500 dark:text-white/50">
                        {meeting.room_id}
                      </p>
                    </div>
                  </div>
                </td>

                <td className="px-6 py-4 text-sm text-gray-600 dark:text-white/65">
                  {meeting.host_name || "Host"}
                </td>

                <td className="px-6 py-4">
                  <span className="inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1 text-xs font-semibold uppercase text-gray-600 dark:bg-white/10 dark:text-white/65">
                    {meeting.guest_access_enabled ? (
                      <Link2 size={14} />
                    ) : (
                      <Video size={14} />
                    )}

                    {meeting.guest_access_enabled ? "Guest link" : "Private"}
                  </span>
                </td>

                {/* <td className="px-6 py-4">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${
                        meeting.status === "active"
                          ? "bg-green-500"
                          : "bg-gray-400"
                      }`}
                    />

                    <span className="text-sm text-gray-600 dark:text-white/65">
                      {meeting.status || "unknown"}
                    </span>
                  </div>
                </td> */}

                <td className="px-6 py-4 text-sm text-gray-600 dark:text-white/65">
                  <span className="inline-flex items-center gap-2">
                    <CalendarDays size={15} />
                    {formatDate(meeting.created_at)}
                  </span>
                </td>

                <td className="px-6 py-4 text-right">
                  <Button
                    type="button"
                    variant="outline"
                    className="gap-2 rounded-xl"
                    onClick={() => onJoinMeeting(meeting.room_id)}
                  >
                    <LogIn size={16} />
                    Join
                  </Button>
                </td>
              </tr>
            ))}

            {meetings.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-10 text-center text-sm text-gray-500 dark:text-white/50"
                >
                  No meetings yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="border-t border-white/20 bg-white/10 p-4 dark:border-white/10 dark:bg-white/5">
        <p className="text-sm text-gray-500 dark:text-white/50">
          Showing {meetings.length} meetings.
        </p>
      </div>
    </div>
  );
}