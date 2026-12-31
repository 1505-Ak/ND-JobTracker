import { applicationDateKey, formatApplicationDate, hasActiveDeadline, localDateKey } from '@/lib/application-dates';
import { useEffect, useState } from 'react';
import {
  Plus,
  Calendar as CalendarIcon,
  Briefcase,
  Eye,
  Settings,
  ChevronLeft,
  ChevronRight,
  Download,
  Search,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ApplicationForm } from '@/components/ApplicationForm';
import { ApplicationCalendar } from '@/components/ApplicationCalendar';
import { AccessibilityPanel } from '@/components/AccessibilityPanel';
import { JobOpenings } from '@/components/JobOpenings';
import Logo from '@/components/Logo';
import { applicationStorageKey, loadApplications, saveApplications } from '@/lib/application-storage';

export interface JobApplication {
  id: string;
  company: string;
  position: string;
  status: 'pending' | 'applied' | 'interview' | 'offer' | 'rejected' | 'withdrawn';
  dateApplied: Date;
  nextAction: string;
  deadline?: Date;
  notes: string;
  priority: 'low' | 'medium' | 'high';
}

const Index = () => {
  const [applications, setApplications] = useState<JobApplication[]>([]);
  const [saveMessage, setSaveMessage] = useState('');
  const [storageError, setStorageError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingApplication, setEditingApplication] = useState<JobApplication | null>(null);
  const [showCalendar, setShowCalendar] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showOpenings, setShowOpenings] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const [dyslexiaMode, setDyslexiaMode] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [largeText, setLargeText] = useState(false);

  // utilities state
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | JobApplication['status']>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | 'low' | 'medium' | 'high'>('all');

  useEffect(() => {
    const refreshApplications = () => {
      try {
        setApplications(loadApplications());
        setStorageError('');
      } catch {
        setStorageError('Saved applications could not be loaded. Check that browser storage is available.');
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === applicationStorageKey || event.key === null) refreshApplications();
    };

    refreshApplications();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // Load settings from localStorage
  useEffect(() => {
    try {
      setHighContrast(localStorage.getItem('highContrast') === 'true');
      setDyslexiaMode(localStorage.getItem('dyslexiaMode') === 'true');
      setDarkMode(localStorage.getItem('darkMode') === 'true');
      setLargeText(localStorage.getItem('largeText') === 'true');
    } catch {
      // Keep default settings when browser storage is unavailable.
    }
  }, []);

  // Apply accessibility classes to body
  useEffect(() => {
    document.body.className = '';
    if (highContrast) document.body.classList.add('high-contrast');
    if (dyslexiaMode) document.body.classList.add('dyslexia-friendly');
    if (darkMode) document.body.classList.add('dark');
    if (largeText) document.body.classList.add('large-text');
  }, [highContrast, dyslexiaMode, darkMode, largeText]);

  const now = new Date();
  const today = localDateKey(now);
  const tomorrow = localDateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
  const upcomingDeadlineCount = applications.filter(hasActiveDeadline).filter(({ deadline }) => {
    const day = applicationDateKey(deadline);
    return day >= today && day <= tomorrow;
  }).length;

  const persistApplications = (
    change: (current: JobApplication[]) => JobApplication[],
    message: string,
  ) => {
    try {
      const updated = change(loadApplications());
      saveApplications(updated);
      setApplications(updated);
      setStorageError('');
      setSaveMessage(message);
      return true;
    } catch {
      setSaveMessage('');
      setStorageError('Changes could not be saved. Check that browser storage is available and has space.');
      return false;
    }
  };

  const addApplication = (app: Omit<JobApplication, 'id'>) => {
    const newApp: JobApplication = { ...app, id: crypto.randomUUID() };
    if (!persistApplications((current) => [...current, newApp], 'Application added.')) return;
    setShowForm(false);
  };

  const updateApplication = (id: string, updates: Partial<JobApplication>) => {
    return persistApplications(
      (current) => current.map((app) => (app.id === id ? { ...app, ...updates } : app)),
      'Application updated.',
    );
  };

  const removeApplication = (app: JobApplication) => {
    if (!window.confirm(`Remove your ${app.position} application at ${app.company}?`)) return;

    persistApplications((current) => current.filter(({ id }) => id !== app.id), 'Application removed.');
  };

  const closeApplicationForm = () => {
    setShowForm(false);
    setEditingApplication(null);
  };

  const saveApplication = (details: Omit<JobApplication, 'id'>) => {
    if (!editingApplication) {
      addApplication(details);
      return;
    }

    if (updateApplication(editingApplication.id, details)) closeApplicationForm();
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      pending: 'bg-teal-100 text-teal-800 border-teal-200',
      applied: 'bg-blue-100 text-blue-800 border-blue-200',
      interview: 'bg-yellow-100 text-yellow-800 border-yellow-200',
      offer: 'bg-green-100 text-green-800 border-green-200',
      rejected: 'bg-gray-100 text-gray-800 border-gray-200',
      withdrawn: 'bg-purple-100 text-purple-800 border-purple-200',
    };
    return colors[status] || colors.applied;
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      low: 'bg-green-50 border-l-green-400',
      medium: 'bg-yellow-50 border-l-yellow-400',
      high: 'bg-red-50 border-l-red-400',
    };
    return colors[priority] || colors.medium;
  };

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setPriorityFilter('all');
  };

  // filters + sorting
  const query = search.trim().toLowerCase();
  const filtered = applications.filter((app) => {
    const matchesSearch = [`${app.company} ${app.position}`, app.notes, app.nextAction]
      .some((value) => value.toLowerCase().includes(query));
    const matchesStatus = statusFilter === 'all' || app.status === statusFilter;
    const matchesPriority = priorityFilter === 'all' || app.priority === priorityFilter;
    return matchesSearch && matchesStatus && matchesPriority;
  });
  const sortedApplications = [...filtered].sort((a, b) => {
    const order = { high: 3, medium: 2, low: 1 } as Record<string, number>;
    return order[b.priority] - order[a.priority];
  });

  // csv export
  const exportCsv = () => {
    const header = [
      'Company',
      'Position',
      'Status',
      'Applied',
      'Deadline',
      'Next Action',
      'Priority',
      'Notes',
    ];
    const rows = applications.map((a) => [
      a.company,
      a.position,
      a.status,
      applicationDateKey(a.dateApplied),
      a.deadline ? applicationDateKey(a.deadline) : '',
      a.nextAction,
      a.priority,
      a.notes.replace(/\n/g, ' '),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((v) => `"${(v ?? '').toString().replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'applications.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-indigo-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-700 p-4 sm:p-6 transition-colors">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <Logo />
            <p className="text-lg text-gray-600 max-w-2xl sm:mt-0">
              Track your applications with kindness and clarity. Every step forward is progress worth celebrating!
              🌟
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={() => setShowSettings(!showSettings)}
              variant="outline"
              size="sm"
              className="focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              aria-label="Open accessibility settings"
            >
              <Settings className="h-4 w-4 mr-2" /> Settings
            </Button>

            <Button
              onClick={() => setShowCalendar(!showCalendar)}
              variant="outline"
              size="sm"
              className="focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <CalendarIcon className="h-4 w-4 mr-2" /> Calendar
            </Button>

            <Button
              onClick={() => setShowForm(true)}
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <Plus className="h-4 w-4 mr-2" /> Add Application
            </Button>

            <Button
              onClick={() => setShowOpenings(true)}
              variant="outline"
              size="sm"
              className="focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <Briefcase className="h-4 w-4 mr-2" /> Job Openings
            </Button>
          </div>
        </div>

        {storageError && (
          <p role="alert" className="fixed inset-x-4 top-4 z-[60] mx-auto max-w-xl rounded border border-red-300 bg-red-50 p-3 text-red-900">
            {storageError}
          </p>
        )}

        {upcomingDeadlineCount > 0 && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-3 text-blue-950">
            <p role="status">
              {upcomingDeadlineCount === 1
                ? '1 deadline today or tomorrow.'
                : `${upcomingDeadlineCount} deadlines today or tomorrow.`}
            </p>
            <Button variant="outline" size="sm" onClick={() => setShowCalendar(true)}>
              View deadlines
            </Button>
          </div>
        )}

        <p role="status" className={saveMessage ? 'rounded-lg bg-green-50 p-3 text-green-900' : 'sr-only'}>
          {saveMessage}
        </p>

        {/* Utility bar */}
        <div className="flex flex-wrap gap-2 my-4 items-center">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search applications"
              aria-label="Search company, position, notes, or next action"
              className="pl-8 pr-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <select
            value={statusFilter}
            aria-label="Filter by status"
            onChange={(e) => setStatusFilter(e.target.value as any)}
            className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All status</option>
            <option value="pending">To Apply</option>
            <option value="applied">Applied</option>
            <option value="interview">Interview</option>
            <option value="offer">Offer</option>
            <option value="rejected">Rejected</option>
            <option value="withdrawn">Withdrawn</option>
          </select>

          <select
            value={priorityFilter}
            aria-label="Filter by priority"
            onChange={(e) => setPriorityFilter(e.target.value as any)}
            className="px-3 py-1.5 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500"
          >
            <option value="all">All priority</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={exportCsv}
            className="flex gap-1 items-center focus:ring-2 focus:ring-blue-500"
          >
            <Download className="h-4 w-4" /> Export CSV
          </Button>
        </div>

        {/* Accessibility Panel */}
        {showSettings && (
          <AccessibilityPanel
            highContrast={highContrast}
            dyslexiaMode={dyslexiaMode}
            darkMode={darkMode}
            largeText={largeText}
            onHighContrastChange={setHighContrast}
            onDyslexiaModeChange={setDyslexiaMode}
            onDarkModeChange={setDarkMode}
            onLargeTextChange={setLargeText}
            onClose={() => setShowSettings(false)}
          />
        )}

        {/* Calendar View */}
        {showCalendar && (
          <ApplicationCalendar applications={applications} onClose={() => setShowCalendar(false)} />
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Total Applications', value: applications.length, icon: Briefcase, color: 'blue' },
            {
              label: 'Active Interviews',
              value: applications.filter((a) => a.status === 'interview').length,
              icon: CalendarIcon,
              color: 'yellow',
            },
            {
              label: 'Offers Received',
              value: applications.filter((a) => a.status === 'offer').length,
              icon: Eye,
              color: 'green',
            },
            {
              label: 'In Progress',
              value: applications.filter((a) => ['applied', 'interview'].includes(a.status)).length,
              icon: Plus,
              color: 'purple',
            },
          ].map((stat, index) => (
            <Card
              key={index}
              className="border-l-4 border-l-current text-current hover:shadow-lg transition-shadow duration-200"
            >
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-600 mb-1">{stat.label}</p>
                    <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                  {/* @ts-ignore */}
                  <stat.icon className={`h-6 w-6 text-${stat.color}-600`} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Applications List */}
        <Card className="shadow-lg">
          <CardHeader>
            <CardTitle className="text-xl font-semibold text-gray-900">
              Your Applications {applications.length > 0 && `(${applications.length})`}
            </CardTitle>
          </CardHeader>
          <CardContent>
            {applications.length === 0 ? (
              <div className="text-center py-12">
                <Briefcase className="h-12 w-12 text-gray-400 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">Ready to start your journey?</h3>
                <p className="text-gray-600 mb-6 max-w-md mx-auto">
                  Add your first job application and begin tracking your progress. Remember, every expert was once a
                  beginner! 💪
                </p>
                <Button
                  onClick={() => setShowForm(true)}
                  className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700"
                >
                  <Plus className="h-4 w-4 mr-2" /> Add Your First Application
                </Button>
              </div>
            ) : sortedApplications.length === 0 ? (
              <div className="space-y-3 py-8 text-center">
                <p role="status" className="text-gray-700">No applications match your search and filters.</p>
                <Button variant="outline" onClick={clearFilters}>Clear filters</Button>
              </div>
            ) : (
              <div className="space-y-4">
                {sortedApplications.map((app) => (
                  <Card
                    key={app.id}
                    className={`border-l-4 hover:shadow-md transition-shadow duration-200 ${getPriorityColor(
                      app.priority,
                    )}`}
                  >
                    <CardContent className="p-4">
                      <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-2">
                            <h3 className="text-lg font-semibold text-gray-900 truncate">{app.position}</h3>
                            <Badge className={`${getStatusColor(app.status)} border`}>
                              {app.status === 'pending'
                                ? 'To Apply'
                                : app.status.charAt(0).toUpperCase() + app.status.slice(1)}
                            </Badge>
                            <Badge variant="outline" className="text-xs">
                              {app.priority} priority
                            </Badge>
                          </div>

                          <p className="text-gray-600 mb-2 font-medium">{app.company}</p>

                          <div className="space-y-1 text-sm text-gray-500">
                            <p>Applied: {formatApplicationDate(app.dateApplied)}</p>
                            {app.deadline && <p>Deadline: {formatApplicationDate(app.deadline)}</p>}
                            {app.nextAction && <p className="font-medium text-blue-600">Next: {app.nextAction}</p>}
                          </div>

                          {app.notes && (
                            <p className="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded border">{app.notes}</p>
                          )}
                        </div>

                        <div className="flex flex-col gap-2 min-w-fit">
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Edit application for ${app.company} ${app.position}`}
                            onClick={() => {
                              setEditingApplication(app);
                              setShowForm(true);
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label={`Remove application for ${app.company} ${app.position}`}
                            onClick={() => removeApplication(app)}
                          >
                            Remove
                          </Button>
                          <select
                            value={app.status}
                            onChange={(e) => updateApplication(app.id, { status: e.target.value as any })}
                            className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            aria-label={`Update status for ${app.company} ${app.position}`}
                          >
                            <option value="pending">To Apply</option>
                            <option value="applied">Applied</option>
                            <option value="interview">Interview</option>
                            <option value="offer">Offer</option>
                            <option value="rejected">Rejected</option>
                            <option value="withdrawn">Withdrawn</option>
                          </select>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Application Form Modal */}
        {showForm && (
          <ApplicationForm
            application={editingApplication ?? undefined}
            onSubmit={saveApplication}
            onClose={closeApplicationForm}
          />
        )}

        {/* Job Openings Modal */}
        {showOpenings && (
          <JobOpenings
            onAdd={addApplication}
            onClose={() => setShowOpenings(false)}
          />
        )}
      </div>
    </div>
  );
};

export default Index; 