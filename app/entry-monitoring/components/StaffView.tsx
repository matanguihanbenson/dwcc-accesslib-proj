"use client";
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { LoadingSpinner } from '@/components/ui/loading-spinner';
import { NotificationService } from '@/lib/notification';

interface EntryLog {
  entry_id: number;
  entry_time: string;
  exit_time: string | null;
  user_id: number;
  rfid_code?: string | null;
  purpose?: string | null;
  verified_by?: number | null;
  user?: {
    full_name: string;
    account_id: string;
    user_type: string;
    year_level?: string;
    department_id?: number;
    department_ref?: {
      name: string;
    };
    program?: {
      name: string;
    };
  };
}

interface StaffViewProps {
  className?: string;
}

export default function StaffView({ className }: StaffViewProps) {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [recentEntries, setRecentEntries] = useState<EntryLog[]>([]);
  const [recentEntriesSearch, setRecentEntriesSearch] = useState('');
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [lastSuccessfulEntry, setLastSuccessfulEntry] = useState<string | null>(null);
  
  // Refs for input fields to manage focus
  const userIdInputRef = useRef<HTMLInputElement>(null);
  const rfidInputRef = useRef<HTMLInputElement>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    user_id: '',
    rfid_code: '',
    full_name: '',
    role: '',
    year_level: '',
    department: '',
    purpose: ''
  });

  // Fetch recent entries
  const fetchRecentEntries = useCallback(async () => {
    try {
      const response = await fetch('/api/entry-logs?limit=10&include_user=true', {
        credentials: 'include',
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'Pragma': 'no-cache',
          'Expires': '0'
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        const logs = (data && (data.data?.logs ?? data.logs)) || [];
        setRecentEntries(logs);
        setLastUpdated(new Date());
        console.log('Recent entries fetched:', logs.length); // Debug log
      }
    } catch (error) {
      console.error('Error fetching recent entries:', error);
    }
  }, []);

  // Load recent entries on mount
  useEffect(() => {
    fetchRecentEntries();
    
    // Refresh every 30 seconds
    const interval = setInterval(fetchRecentEntries, 30000);
    
    // Add keyboard shortcut for clearing form (Ctrl+R or Esc)
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.ctrlKey && e.key === 'r')) {
        e.preventDefault();
        clearForm();
        // Focus RFID input for scanner workflow
        rfidInputRef.current?.focus();
      }
    };
    
    document.addEventListener('keydown', handleKeyDown);
    
    return () => {
      clearInterval(interval);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [fetchRecentEntries]);

  // Auto-focus RFID field on component mount for scanner-first workflow
  useEffect(() => {
    // Delay focus slightly to ensure component is fully mounted
    const timer = setTimeout(() => {
      rfidInputRef.current?.focus();
    }, 100);
    
    return () => clearTimeout(timer);
  }, []);

  const recentEntriesArray: EntryLog[] = Array.isArray(recentEntries) ? recentEntries : [];
  const normalizedRecentEntriesSearch = recentEntriesSearch.trim().toLowerCase();
  const filteredRecentEntries = normalizedRecentEntriesSearch
    ? recentEntriesArray.filter((entry) => {
        if (!entry || typeof entry !== 'object') return false;

        const searchableParts = [
          entry.user?.full_name,
          entry.user?.account_id,
          typeof entry.user_id === 'number' ? String(entry.user_id) : undefined,
          entry.rfid_code ?? undefined,
          entry.user?.department_ref?.name,
          entry.user?.program?.name,
          entry.purpose ?? undefined,
        ]
          .filter(Boolean)
          .map((value) => String(value).toLowerCase());

        return searchableParts.some((part) => part.includes(normalizedRecentEntriesSearch));
      })
    : recentEntriesArray;

  // Real-time updates via Server-Sent Events (SSE)
  useEffect(() => {
    const source = new EventSource('/api/entry-logs/stream');
    source.onmessage = (event) => {
      if (!event.data) return;
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'entry-log' && data.payload) {
          setRecentEntries(prev => {
            const next = [data.payload, ...prev];
            return next.slice(0, 10);
          });
          setLastUpdated(new Date());
        }
      } catch (_) {
        // ignore parse errors
      }
    };
    source.onerror = () => {
      // Attempt simple reconnect by closing; browser will retry automatically for EventSource
      source.close();
      // Fallback fetch to ensure UI not stale
      fetchRecentEntries();
    };
    return () => source.close();
  }, [fetchRecentEntries]);

  // Handle form input changes
  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  // Handle Enter key press for fast RFID entry
  const handleKeyPress = (e: React.KeyboardEvent, field: string) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (field === 'rfid_code' && formData.rfid_code) {
        // Auto-submit on RFID Enter if we have data
        handleSubmit(e as any);
      } else if (field === 'user_id' && formData.user_id) {
        // Auto-submit on User ID Enter if we have data  
        handleSubmit(e as any);
      }
    }
  };

  // Validate user exists
  const validateUser = async (userId: string, rfidCode: string) => {
    try {
      let response;
      
      if (userId) {
        // Use fast RESTful endpoint for account_id
        response = await fetch(`/api/staff/users/${encodeURIComponent(userId)}`, {
          credentials: 'include'
        });
      } else {
        // Use fast RESTful endpoint for RFID
        response = await fetch(`/api/staff/users/rfid/${encodeURIComponent(rfidCode)}`, {
          credentials: 'include'
        });
      }
      
      if (response.ok) {
        const payload = await response.json();
        const user = (payload && (payload.data?.user ?? payload.user)) || null;
        const found = (payload && (payload.data?.found ?? payload.found)) ?? !!user;
        return found && user ? user : null;
      }
      return null;
    } catch (error) {
      console.error('Error validating user:', error);
      return null;
    }
  };

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!formData.user_id && !formData.rfid_code) {
      NotificationService.warning(
        'Missing Information',
        'Please enter either User ID or RFID Code to log an entry.'
      );
      return;
    }
    
    setSubmitting(true);
    
    try {
      // First, validate if user exists
      const user = await validateUser(formData.user_id, formData.rfid_code);
      
      if (!user) {
        // Show SweetAlert2 error for non-existent user
        await NotificationService.error(
          'User Not Found',
          formData.user_id 
            ? `No user found with ID: ${formData.user_id}`
            : `No user found with RFID: ${formData.rfid_code}`
        );
        setSubmitting(false);
        return;
      }
      
      // If user is inactive, show centered modal and block logging
      if (user.status !== 'ACTIVE') {
        await NotificationService.error(
          'Account Inactive',
          `${user.full_name} your account is inactive, please please proceed library office.`
        );
        setSubmitting(false);
        return;
      }
      
      // User exists and is ACTIVE, proceed with entry logging using numeric user_id from lookup
      const response = await fetch('/api/entry-logs', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        credentials: 'include',
        body: JSON.stringify({
          user_id: user.user_id, // use numeric primary key
          rfid_code: formData.rfid_code || undefined,
          purpose: formData.purpose || 'General'
        })
      });
      
      if (response.ok) {
        const result = await response.json();
        
        // Store success info for visual feedback without blocking
        setLastSuccessfulEntry(`${user.full_name} (${user.account_id}) logged successfully`);
        
        // Clear the success message after 3 seconds
        setTimeout(() => {
          setLastSuccessfulEntry(null);
        }, 3000);
        
        // Clear form immediately for next user
        setFormData({
          user_id: '',
          rfid_code: '',
          full_name: '',
          role: '',
          year_level: '',
          department: '',
          purpose: ''
        });
        
        // Refresh recent entries without delay for immediate feedback
        fetchRecentEntries();
        
        // Focus back to RFID input for fast scanner workflow
        setTimeout(() => rfidInputRef.current?.focus(), 100);
      } else {
        // Robust error handling: try JSON first, then plain text
        let message = '';
        try {
          const errJson = await response.json();
          message = errJson?.error || errJson?.message || '';
        } catch {
          try {
            message = await response.text();
          } catch {
            message = '';
          }
        }
        await NotificationService.error(
          'Failed to Log Entry',
          message || 'An unexpected error occurred while logging the entry.'
        );
      }
    } catch (error) {
      console.error('Error logging entry:', error);
      await NotificationService.error(
        'Connection Error',
        'Failed to connect to the server. Please check your connection and try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  // Clear form
  const clearForm = () => {
    setFormData({
      user_id: '',
      rfid_code: '',
      full_name: '',
      role: '',
      year_level: '',
      department: '',
      purpose: ''
    });
    // Return focus to RFID field after clearing
    setTimeout(() => rfidInputRef.current?.focus(), 50);
  };

  // Auto-fill user info based on ID
  const handleUserIdBlur = async () => {
    if (!formData.user_id) return;
    
    try {
      const response = await fetch(`/api/staff/users/${encodeURIComponent(formData.user_id)}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const payload = await response.json();
        const userResp = (payload && (payload.data?.user ?? payload.user)) || null;
        const found = (payload && (payload.data?.found ?? payload.found)) ?? !!userResp;
        if (found && userResp) {
          setFormData(prev => ({
            ...prev,
            full_name: userResp.full_name,
            role: userResp.user_type,
            year_level: userResp.year_level || '',
            department: userResp.department_name || ''
          }));
          
          // Show toast notification for successful lookup with status warning if inactive
          if (userResp.status !== 'ACTIVE') {
            NotificationService.toast(`Found: ${userResp.full_name} (${userResp.status})`, 'warning');
          } else {
            NotificationService.toast(`Found: ${userResp.full_name}`, 'success');
          }
        } else {
          // Clear form fields if user not found
          setFormData(prev => ({
            ...prev,
            full_name: '',
            role: '',
            year_level: '',
            department: ''
          }));
          
          // Show toast notification for user not found
          NotificationService.toast('User not found', 'warning');
        }
      }
    } catch (error) {
      console.error('Error looking up user:', error);
      NotificationService.toast('Error looking up user', 'error');
    }
  };

  // Auto-fill user info based on RFID
  const handleRfidBlur = async () => {
    if (!formData.rfid_code) return;
    
    try {
      const response = await fetch(`/api/staff/users/rfid/${encodeURIComponent(formData.rfid_code)}`, {
        credentials: 'include'
      });
      
      if (response.ok) {
        const payload = await response.json();
        const userResp = (payload && (payload.data?.user ?? payload.user)) || null;
        const found = (payload && (payload.data?.found ?? payload.found)) ?? !!userResp;
        if (found && userResp) {
          setFormData(prev => ({
            ...prev,
            full_name: userResp.full_name,
            role: userResp.user_type,
            year_level: userResp.year_level || '',
            department: userResp.department_name || ''
          }));
          
          // Show toast notification for successful lookup with status warning if inactive
          if (userResp.status !== 'ACTIVE') {
            NotificationService.toast(`Found: ${userResp.full_name} (${userResp.status})`, 'warning');
          } else {
            NotificationService.toast(`Found: ${userResp.full_name}`, 'success');
          }
        } else {
          // Clear form fields if user not found
          setFormData(prev => ({
            ...prev,
            full_name: '',
            role: '',
            year_level: '',
            department: ''
          }));
          
          // Show toast notification for user not found
          NotificationService.toast('RFID not found', 'warning');
        }
      }
    } catch (error) {
      console.error('Error looking up user by RFID:', error);
      NotificationService.toast('Error looking up RFID', 'error');
    }
  };

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  };

  return (
    <div className={`max-w-full ${className}`}>


      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Entry Form - Takes 2 columns on extra large screens */}
        <div className="xl:col-span-2">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-xl font-semibold text-gray-800">
                  Log New Entry
                </h2>
                <p className="text-xs text-gray-500 mt-1">
                  Press Enter to submit • Press Esc to clear form
                </p>
              </div>
              {lastSuccessfulEntry && (
                <div className="bg-green-50 border border-green-200 text-green-800 px-3 py-1 rounded-md text-sm animate-pulse">
                  <i className="fas fa-check-circle mr-1"></i>
                  {lastSuccessfulEntry}
                </div>
              )}
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* ID Input Methods */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    User ID <span className="text-gray-400">(Alternative)</span>
                  </label>
                  <Input
                    ref={userIdInputRef}
                    type="text"
                    value={formData.user_id}
                    onChange={(e) => handleInputChange('user_id', e.target.value)}
                    onBlur={handleUserIdBlur}
                    onKeyPress={(e) => handleKeyPress(e, 'user_id')}
                    placeholder="Enter User ID or ID Number"
                    disabled={!!formData.rfid_code}
                    autoComplete="off"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    RFID Code <span className="text-red-500">*</span>
                  </label>
                  <Input
                    ref={rfidInputRef}
                    type="text"
                    value={formData.rfid_code}
                    onChange={(e) => handleInputChange('rfid_code', e.target.value)}
                    onBlur={handleRfidBlur}
                    onKeyPress={(e) => handleKeyPress(e, 'rfid_code')}
                    placeholder="Scan or enter RFID"
                    disabled={!!formData.user_id}
                    autoComplete="off"
                  />
                </div>
              </div>

              {/* Auto-filled User Information */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Full Name
                  </label>
                  <Input
                    type="text"
                    value={formData.full_name}
                    onChange={(e) => handleInputChange('full_name', e.target.value)}
                    placeholder="Auto-filled from ID"
                    className="bg-gray-50"
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Role/Type
                  </label>
                  <Input
                    type="text"
                    value={formData.role}
                    placeholder="Auto-filled from ID"
                    className="bg-gray-50"
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Year Level
                  </label>
                  <Select
                    value={formData.year_level}
                    onValueChange={(value) => handleInputChange('year_level', value)}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue placeholder="Select year level" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Select year level</SelectItem>
                      <SelectItem value="1st Year">1st Year</SelectItem>
                      <SelectItem value="2nd Year">2nd Year</SelectItem>
                      <SelectItem value="3rd Year">3rd Year</SelectItem>
                      <SelectItem value="4th Year">4th Year</SelectItem>
                      <SelectItem value="Graduate">Graduate</SelectItem>
                      <SelectItem value="N/A">N/A (Staff/Faculty)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Department
                  </label>
                  <Input
                    type="text"
                    value={formData.department}
                    onChange={(e) => handleInputChange('department', e.target.value)}
                    placeholder="Auto-filled from ID"
                  />
                </div>
              </div>

              {/* Purpose */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Purpose (Optional)
                </label>
                <Select
                  value={formData.purpose}
                  onValueChange={(value) => handleInputChange('purpose', value)}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Select purpose" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Select purpose</SelectItem>
                    <SelectItem value="Study">Study</SelectItem>
                    <SelectItem value="Research">Research</SelectItem>
                    <SelectItem value="Borrow Books">Borrow Books</SelectItem>
                    <SelectItem value="Return Books">Return Books</SelectItem>
                    <SelectItem value="Meeting">Meeting</SelectItem>
                    <SelectItem value="Event">Event</SelectItem>
                    <SelectItem value="General">General</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                <Button
                  type="submit"
                  disabled={submitting || (!formData.user_id && !formData.rfid_code)}
                  className="flex-1"
                >
                  {submitting ? (
                    <>
                      <LoadingSpinner size="sm" className="mr-2" />
                      Logging Entry...
                    </>
                  ) : (
                    'Log Entry'
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearForm}
                  disabled={submitting}
                >
                  Clear
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* Recent Entries - Takes 1 column */}
        <div className="xl:col-span-1">
          <Card className="h-full flex flex-col">
            <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold text-gray-800">
                  Recent Entries
                </h3>
                {lastUpdated && (
                  <p className="text-xs text-gray-500 mt-1">
                    Last updated: {lastUpdated.toLocaleTimeString()}
                  </p>
                )}
              </div>
              <button
                onClick={fetchRecentEntries}
                className="px-2 py-1 text-xs bg-blue-50 text-blue-700 rounded hover:bg-blue-100 transition-colors"
                title="Refresh recent entries"
              >
                <i className="fas fa-sync-alt mr-1"></i>
                Refresh
              </button>
            </div>

            <div className="px-4 py-3 border-b border-gray-200">
              <Input
                value={recentEntriesSearch}
                onChange={(e) => setRecentEntriesSearch(e.target.value)}
                placeholder="Search recent entries..."
                className="h-9"
              />
            </div>

            <div className="flex-1 p-4 overflow-y-auto max-h-[600px]">
              <div className="space-y-3">
                {recentEntriesArray.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p className="text-sm">No recent entries found</p>
                    <p className="text-xs mt-1">Entries will appear here as they are logged</p>
                  </div>
                ) : filteredRecentEntries.length === 0 ? (
                  <div className="text-center py-8 text-gray-500">
                    <p className="text-sm">No matching entries</p>
                    <p className="text-xs mt-1">Try a different search term</p>
                  </div>
                ) : (
                  filteredRecentEntries.map((entry) => (
                    <div
                      key={entry.entry_id}
                      className="bg-gray-50 rounded-lg p-3 border border-gray-100 hover:bg-gray-100 transition-colors"
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-medium text-gray-800 text-sm">
                          {entry.user?.full_name || `User ID: ${entry.user_id}`}
                        </span>
                        <Badge
                          variant={entry.exit_time ? "default" : "success"}
                          className="text-xs"
                        >
                          {entry.exit_time ? 'Exited' : 'Inside'}
                        </Badge>
                      </div>
                      <div className="text-xs text-gray-600 space-y-1">
                        <p>ID: {entry.user?.account_id || entry.user_id}</p>
                        <p>{entry.user?.department_ref?.name || 'N/A'}</p>
                        {entry.user?.year_level && (
                          <p>Year: {entry.user.year_level}</p>
                        )}
                        <p className="text-gray-500">
                          Entry: {formatTime(entry.entry_time)}
                          {entry.exit_time && (
                            <span className="ml-2">
                              Exit: {formatTime(entry.exit_time)}
                            </span>
                          )}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* View All Button */}
            <div className="p-4 border-t border-gray-200">
              <Link href="/entry-monitoring/logs" className="block">
                <Button variant="outline" size="sm" className="w-full">
                  View All Entry Logs
                </Button>
              </Link>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
