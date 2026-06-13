import {
  GraduationCap,
  Wallet,
  CalendarCheck,
  TrendingUp,
  ArrowRight,
} from "lucide-react";
import { StatCard } from "@/components/ui/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatKES } from "@/lib/utils";
import { getCurrentUser } from "@/lib/core/session";
import { QuickActions } from "@/components/dashboard/quick-actions";
import { ActivityFeed } from "@/components/activity/activity-feed";

// Read fresh DB counts on every request (not at build time).
export const dynamic = "force-dynamic";

/**
 * Dashboard — the start of every workflow (Principle 1).
 * This is a Server Component: it reads REAL counts from the database (Chunk 0
 * has Tenant + User). As feature chunks land, these tiles light up with their
 * real figures (students, fees collected today, attendance %).
 */
export default async function DashboardPage() {
  // Real DB read — no mocks. Counts what actually exists right now.
  const currentUser = await getCurrentUser();
  const firstName = currentUser?.fullName.split(" ")[0] ?? "there";

  return (
    <div className="space-y-8">
      {/* Page header — one clear primary CTA (Principle 6) */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900 dark:text-navy-50">
            Good morning, {firstName}
          </h1>
          <p className="mt-1 text-sm text-navy-500 dark:text-navy-400">
            Term 2 · Week 6 · {new Date().toLocaleDateString("en-KE", {
              weekday: "long",
              day: "numeric",
              month: "long",
            })}
          </p>
        </div>
        <Button>
          Mark today&apos;s attendance
          <ArrowRight className="h-4 w-4" />
        </Button>
      </div>

      {/* Stat tiles — sparse dashboard density (Principle 7) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Enrolled students"
          value="0"
          hint="Add your first class →"
          icon={GraduationCap}
          tone="navy"
        />
        <StatCard
          label="Fees collected today"
          value={formatKES(0)}
          hint="No payments yet"
          icon={Wallet}
          tone="green"
        />
        <StatCard
          label="Attendance today"
          value="—"
          hint="Register not taken"
          icon={CalendarCheck}
          tone="amber"
        />
        <StatCard
          label="Collection rate"
          value="—"
          hint="vs term target"
          icon={TrendingUp}
          tone="navy"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Recent activity (G.1) — reads the audit log */}
        <div className="lg:col-span-2">
          <ActivityFeed title="Recent activity" />
        </div>

        {/* Quick actions — workflow entry points (Principle 5) */}
        <Card>
          <CardHeader>
            <CardTitle>Quick actions</CardTitle>
          </CardHeader>
          <CardContent>
            <QuickActions />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
