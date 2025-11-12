"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { notify } from "@/lib/notification";
import { UserRole } from "@/types";

interface SystemSettings {
  fines: {
    book_fine_per_day: number;
    locker_fine_per_hour: number;
    max_book_fine: number;
    max_locker_fine: number;
    grace_period_days: number;
    grace_period_hours: number;
  };
}

const defaultSettings: SystemSettings = {
  fines: {
    book_fine_per_day: 5,
    locker_fine_per_hour: 20,
    max_book_fine: 100,
    max_locker_fine: 500,
    grace_period_days: 3,
    grace_period_hours: 2,
  },
};

export default function FineSystemSettingsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [settings, setSettings] = useState<SystemSettings>(defaultSettings);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (status === "loading") return;
    if (!session) {
      router.push("/login");
      return;
    }
    if ((session.user.role as UserRole) !== UserRole.SUPER_ADMIN) {
      router.push("/dashboard");
      return;
    }
    fetchSettings();
  }, [session, status, router]);

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const response = await fetch("/api/system-settings", {
        credentials: "include",
      });
      if (response.ok) {
        const data = await response.json();
        setSettings(data.data || defaultSettings);
      } else {
        setSettings(defaultSettings);
      }
    } catch (error) {
      setSettings(defaultSettings);
      notify.error("Error", "Failed to load settings");
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async () => {
    try {
      setSaving(true);
      const response = await fetch("/api/system-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(settings),
      });
      if (response.ok) {
        notify.success("Success", "Settings saved successfully");
      } else {
        const errorData = await response.json();
        notify.error("Error", errorData.error || "Failed to save settings");
      }
    } catch (error) {
      notify.error("Error", "Network error occurred while saving settings");
    } finally {
      setSaving(false);
    }
  };

  const handleInputChange = (field: keyof SystemSettings["fines"], value: string) => {
    const numValue = parseFloat(value) || 0;
    setSettings((prev) => ({
      ...prev,
      fines: {
        ...prev.fines,
        [field]: numValue,
      },
    }));
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex items-center justify-center min-h-[40vh]">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-6 max-w-5xl">
      <div className="mb-6">
        <h1 className="text-2xl font-bold mb-1 text-gray-900 flex items-center gap-2">
          
          Fine System Settings
        </h1>
        <p className="text-gray-600 text-sm">
          Configure fine rates for books and lockers, grace periods, and maximum fine amounts.
        </p>
      </div>
      
      <Card>
        <CardContent className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">Book Fine per Day (₱)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={settings.fines.book_fine_per_day}
                onChange={(e) => handleInputChange("book_fine_per_day", e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">Max Book Fine (₱)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={settings.fines.max_book_fine}
                onChange={(e) => handleInputChange("max_book_fine", e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">Book Grace Period (days)</label>
              <Input
                type="number"
                min="0"
                value={settings.fines.grace_period_days}
                onChange={(e) => handleInputChange("grace_period_days", e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">Locker Fine per Hour (₱)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={settings.fines.locker_fine_per_hour}
                onChange={(e) => handleInputChange("locker_fine_per_hour", e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">Max Locker Fine (₱)</label>
              <Input
                type="number"
                step="0.01"
                min="0"
                value={settings.fines.max_locker_fine}
                onChange={(e) => handleInputChange("max_locker_fine", e.target.value)}
                className="w-full"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2 text-gray-700">Locker Grace Period (hours)</label>
              <Input
                type="number"
                min="0"
                value={settings.fines.grace_period_hours}
                onChange={(e) => handleInputChange("grace_period_hours", e.target.value)}
                className="w-full"
              />
            </div>
          </div>
          
          <div className="bg-gray-50 p-4 rounded-lg mb-6">
            <h4 className="font-medium text-gray-900 mb-2">Current Fine Structure:</h4>
            <div className="text-sm text-gray-700 space-y-1">
              <p><strong>Books:</strong> ₱{settings.fines.book_fine_per_day}/day after {settings.fines.grace_period_days} day(s) grace period (Max: ₱{settings.fines.max_book_fine})</p>
              <p><strong>Lockers:</strong> ₱{settings.fines.locker_fine_per_hour}/hour after {settings.fines.grace_period_hours} hour(s) grace period (Max: ₱{settings.fines.max_locker_fine})</p>
            </div>
          </div>
          
          <div className="flex justify-end">
            <Button onClick={handleSaveSettings} disabled={saving} className="min-w-32">
              {saving ? (
                <>
                  <i className="fas fa-spinner fa-spin mr-2"></i>Saving...
                </>
              ) : (
                <>
                  <i className="fas fa-save mr-2"></i>Save Settings
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
