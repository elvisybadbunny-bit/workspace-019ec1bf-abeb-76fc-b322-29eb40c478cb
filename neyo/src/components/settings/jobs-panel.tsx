"use client";

import * as React from "react";
import { Play, Loader2, Clock, CheckCircle2, XCircle, RotateCw } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";

interface Schedule {
  name: string;
  hour: number;
  minute: number;
  description: string;
}
interface Run {
  id: string;
  name: string;
  status: string;
  progress: number;
  attempts: number;
  result: string | null;
  error: string | null;
  createdAt: string;
}

const TONE: Record<string, "green" | "red" | "amber" | "neutral"> = {
  SUCCESS: "green",
  FAILED: "red",
  RUNNING: "amber",
  PENDING: "neutral",
};

export function JobsPanel() {
  const { toast } = useToast();
  const [schedules, setSchedules] = React.useState<Schedule[]>([]);
  const [runs, setRuns] = React.useState<Run[]>([]);
  const [busy, setBusy] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    const res = await fetch("/api/jobs");
    const json = await res.json();
    if (json.ok) {
      setSchedules(json.data.schedules);
      setRuns(json.data.runs);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  async function run(name: string) {
    setBusy(name);
    try {
      const res = await fetch("/api/jobs/tick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ only: name, force: true }),
      });
      const json = await res.json();
      if (json.ok) toast({ title: `Ran ${name}`, tone: "success" });
      else toast({ title: json.error?.message || "Run failed", tone: "error" });
      await load();
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Scheduled jobs (Africa/Nairobi)</CardTitle>
          <Button size="sm" variant="ghost" onClick={load}>
            <RotateCw className="h-4 w-4" /> Refresh
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <ul className="divide-y divide-navy-100 dark:divide-navy-800">
            {schedules.map((s) => (
              <li key={s.name} className="flex items-center justify-between gap-4 px-5 py-4">
                <div>
                  <p className="text-sm font-medium text-navy-900 dark:text-navy-50">{s.name}</p>
                  <p className="flex items-center gap-1 text-xs text-navy-400 dark:text-navy-500">
                    <Clock className="h-3 w-3" />
                    {String(s.hour).padStart(2, "0")}:{String(s.minute).padStart(2, "0")} EAT — {s.description}
                  </p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => run(s.name)} disabled={busy !== null}>
                  {busy === s.name ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
                  Run now
                </Button>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Recent runs</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {runs.length === 0 ? (
            <p className="px-5 py-8 text-center text-sm text-navy-400">No job runs yet.</p>
          ) : (
            <ul className="divide-y divide-navy-100 dark:divide-navy-800">
              {runs.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-4 px-5 py-3">
                  <div className="flex items-center gap-3">
                    {r.status === "SUCCESS" ? (
                      <CheckCircle2 className="h-4 w-4 text-green-600" />
                    ) : r.status === "FAILED" ? (
                      <XCircle className="h-4 w-4 text-red-600" />
                    ) : (
                      <Loader2 className="h-4 w-4 animate-spin text-amber-600" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-navy-900 dark:text-navy-50">{r.name}</p>
                      <p className="text-xs text-navy-400 dark:text-navy-500">
                        {new Date(r.createdAt).toLocaleString("en-KE")} · attempt {r.attempts}
                        {r.result ? ` · ${r.result}` : ""}
                        {r.error ? ` · ${r.error}` : ""}
                      </p>
                    </div>
                  </div>
                  <Badge tone={TONE[r.status] ?? "neutral"}>{r.status}</Badge>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
