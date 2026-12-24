import React, { useState, useEffect } from 'react';
import { AlertCircle, Trash2, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { adminSOSAPI, busLocationAPI, busAPI } from '../../lib/api';
import type { SOSReport, IncidentReport, Bus as BusType } from '../../types';
import { motion } from 'framer-motion';
import {
  Users,
  Bus,
  MessageSquare,
  Package,
  BarChart3,
  AlertTriangle,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { adminAPI } from '../../lib/api';
import api from '../../lib/api';
import { timetableAPI } from '../../lib/api';
import { AdminAnalytics } from '../../types';
import BusMap from '../BusTracking/BusMap';
import NotificationBell from '../notification/NotificationBell';

import { API_BASE_URL as API } from '../../config';

const AdminDashboard: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [feedbackStats, setFeedbackStats] = useState<{ pending: number, resolved: number, percent_resolved: number, total: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [buses, setBuses] = useState<BusType[]>([]);

  // SOS/Incident state
  const [sosReports, setSOSReports] = useState<SOSReport[]>([]);
  const [incidentReports, setIncidentReports] = useState<IncidentReport[]>([]);
  const [sosLoading, setSOSLoading] = useState(false);
  const [incidentLoading, setIncidentLoading] = useState(false);

  // Timetable upload state
  const [ttFile, setTTFile] = useState<File | null>(null);
  const [ttUploading, setTTUploading] = useState(false);
  const [ttUrl, setTTUrl] = useState<string | null>(null);

  useEffect(() => {
    const fetchAnalytics = async () => {
      try {
        const [analyticsRes, feedbackRes] = await Promise.allSettled([
          adminAPI.getAnalytics(),
          api.get(`${API}/feedback/stats`).then(res => res.data)
        ]);

        if (analyticsRes.status === 'fulfilled') {
          setAnalytics(analyticsRes.value);
        } else {
          console.error('Error fetching analytics:', analyticsRes.reason);
        }

        if (feedbackRes.status === 'fulfilled') {
          setFeedbackStats(feedbackRes.value);
        } else {
          console.error('Error fetching feedback stats:', feedbackRes.reason);
          setFeedbackStats({ pending: 0, resolved: 0, percent_resolved: 0, total: 0 });
        }
      } catch (error) {
        console.error('Error fetching analytics:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchAnalytics();
  }, []);

  useEffect(() => {
    const fetchBuses = async () => {
      try {
        // Fetch actual bus data (with busNumber, driver, route, etc.)
        const allBuses = await busAPI.getBuses();
        // Fetch location data from realtime DB
        const locationData = await busLocationAPI.getAllLocations();
        // Build a lookup: location bus_id -> location data
        const locMap: Record<string, any> = {};
        for (const loc of locationData) {
          if (loc.id) locMap[loc.id] = loc;
        }
        // Merge: enrich each bus with its location, and ensure busNumber is present
        const merged = allBuses.map((bus: any) => ({
          ...bus,
          // Ensure number field is set for BusMap popup
          number: bus.busNumber || bus.number || bus.id,
          // Merge location data if available
          ...(locMap[bus.id] ? { _hasLocation: true } : {}),
        }));
        // Also add any location-only entries that aren't in the buses collection
        for (const loc of locationData) {
          if (!merged.find((b: any) => b.id === loc.id)) {
            merged.push({ ...loc, number: loc.busNumber || loc.id });
          }
        }
        setBuses(merged);
      } catch (error) {
        console.error('Error fetching buses:', error);
        // Fallback: try location-only data
        try {
          const busData = await busLocationAPI.getAllLocations();
          setBuses(busData.map((b: any) => ({ ...b, number: b.busNumber || b.id })));
        } catch { /* ignored */ }
      }
    };
    fetchBuses();
  }, []);

  // Fetch SOS/Incident reports
  useEffect(() => {
    const fetchReports = async () => {
      setSOSLoading(true);
      setIncidentLoading(true);
      try {
        const [sos, incidents] = await Promise.all([
          adminSOSAPI.getSOSReports(),
          adminSOSAPI.getIncidentReports(),
        ]);
        setSOSReports(sos);
        setIncidentReports(incidents);
      } catch {
        toast.error('Failed to load reports');
      } finally {
        setSOSLoading(false);
        setIncidentLoading(false);
      }
    };
    fetchReports();
  }, []);

  // On mount, set timetable URL
  useEffect(() => {
    setTTUrl(timetableAPI.getTimetableUrl());
  }, []);

  const handleSOSStatus = async (id: string, status: string) => {
    try {
      await adminSOSAPI.updateSOSReport(id, status);
      setSOSReports(reports => reports.map(r => r.id === id ? { ...r, status } : r));
      toast.success('SOS status updated');
    } catch {
      toast.error('Failed to update SOS');
    }
  };
  const handleSOSDelete = async (id: string) => {
    try {
      await adminSOSAPI.deleteSOSReport(id);
      setSOSReports(reports => reports.filter(r => r.id !== id));
      toast.success('SOS deleted');
    } catch {
      toast.error('Failed to delete SOS');
    }
  };
  const handleIncidentStatus = async (id: string, status: string) => {
    try {
      await adminSOSAPI.updateIncidentReport(id, status);
      setIncidentReports(reports => reports.map(r => r.id === id ? { ...r, status } : r));
      toast.success('Incident status updated');
    } catch {
      toast.error('Failed to update incident');
    }
  };
  const handleIncidentDelete = async (id: string) => {
    try {
      await adminSOSAPI.deleteIncidentReport(id);
      setIncidentReports(reports => reports.filter(r => r.id !== id));
      toast.success('Incident deleted');
    } catch {
      toast.error('Failed to delete incident');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 border-4 border-[#E2231A] border-t-transparent rounded-full animate-spin"></div>
          <span className="text-[#A0A0A0]">Loading admin dashboard...</span>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="min-h-screen bg-dark flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <p className="text-[#A0A0A0]">Failed to load dashboard data</p>
        </div>
      </div>
    );
  }

  const quickActions = [
    {
      icon: Users,
      title: 'Manage Users',
      description: 'View and manage user accounts',
      path: '/admin/users',
      color: 'blue',
      count: analytics.totalUsers,
    },
    {
      icon: MessageSquare,
      title: 'Review Feedback',
      description: 'Handle user feedback and complaints',
      path: '/admin/feedback',
      color: 'green',
      count: feedbackStats ? feedbackStats.pending : 0,
    },
    {
      icon: AlertTriangle,
      title: 'SOS Reports',
      description: 'View and manage SOS reports',
      path: '/admin/sos-reports',
      color: 'red',
      count: sosReports.length,
    },
    {
      icon: AlertCircle,
      title: 'Incident Reports',
      description: 'View and manage Incident reports',
      path: '/admin/incident-reports',
      color: 'yellow',
      count: incidentReports.length,
    },
    {
      icon: Package,
      title: 'Lost & Found',
      description: 'Manage lost and found items',
      path: '/admin/lost-found',
      color: 'orange',
      count: analytics.totalLostFound - analytics.matchedItems,
    },
    {
      icon: Bus,
      title: 'Bus Management',
      description: 'Add, edit, assign, and manage buses',
      path: '/admin/buses',
      color: 'teal',
      count: analytics.totalBuses,
    },
    {
      icon: BarChart3,
      title: 'Analytics',
      description: 'View detailed reports',
      path: '/admin/analytics',
      color: 'purple',
      count: '24h',
    },
    {
      icon: UserIcon,
      title: 'Profile',
      description: 'Manage your account',
      path: '/profile',
      color: 'red',
      count: '',
    },
  ];

  // ...existing code...

  const handleTTUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ttFile) return toast.error('Select a PDF file');
    setTTUploading(true);
    try {
      // Always use 'bus_timetable.pdf' as filename (handled in timetableAPI)
      await timetableAPI.uploadTimetable(ttFile);
      setTTUrl(timetableAPI.getTimetableUrl());
      toast.success('Timetable uploaded!');
    } catch {
      toast.error('Upload failed');
    } finally {
      setTTUploading(false);
    }
  };

  return (
    <div className="min-h-screen bg-dark p-4 sm:p-6 lg:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="mb-8 flex items-center justify-between"
        >
          <div>
            <h1 className="text-xl font-bold text-white mb-2 leading-tight">
              Admin Dashboard 🚌
            </h1>
            <p className="text-[#A0A0A0] text-sm leading-relaxed">
              Monitor and manage the Busora platform operations.
            </p>
          </div>
          <NotificationBell userType="admin" userId={user?.id || ''} />
        </motion.div>

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.2 }}
          className="mb-8"
        >
          <h2 className="text-lg font-bold text-white mb-6">Quick Actions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {quickActions.map((action, index) => {
              const Icon = action.icon;
              return (
                <motion.div
                  key={index}
                  whileHover={{ scale: 1.02, y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  className="cursor-pointer bg-dark-card rounded-xl border border-dark-border p-5 hover:bg-dark-secondary transition-all duration-200"
                  onClick={() => navigate(action.path)}
                >
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 rounded-lg bg-dark-secondary">
                      <Icon className="w-5 h-5 text-[#E2231A] flex-shrink-0" />
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-white">
                        {typeof action.count === 'string' ? action.count : action.count.toLocaleString()}
                      </p>
                      {typeof action.count === 'number' && action.count > 0 && (
                        <div className="w-2 h-2 bg-red-500 rounded-full ml-auto"></div>
                      )}
                    </div>
                  </div>
                  <h3 className="text-sm font-semibold text-white mb-1">
                    {action.title}
                  </h3>
                  <p className="text-[#A0A0A0] text-xs">
                    {action.description}
                  </p>
                </motion.div>
              );
            })}
          </div>
        </motion.div>

        {/* Live Bus Map for Admin - Larger Size */}
        <div className="mt-8 mb-10 relative z-0">
          <h2 className="text-lg font-bold mb-4 text-white">Live Bus Locations</h2>
          <div className="map-container-wrapper w-full h-[600px] bg-dark-card rounded-xl border border-dark-border overflow-hidden">
            <BusMap buses={buses} />
          </div>
        </div>

        {/* Timetable Upload Section - moved below map */}
        <div className="max-w-2xl mx-auto bg-dark-card rounded-xl border border-dark-border p-6 mb-10 mt-8">
          <h2 className="text-lg font-bold mb-3 text-white">Upload Bus Timetable PDF</h2>
          <form onSubmit={handleTTUpload} className="flex flex-col gap-4">
            <input
              type="file"
              accept="application/pdf"
              onChange={e => setTTFile(e.target.files?.[0] || null)}
              className="block w-full text-sm text-white file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-dark-secondary file:text-white hover:file:bg-dark-secondary"
              disabled={ttUploading}
            />
            <button
              type="submit"
              className="px-6 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white font-medium text-sm transition-colors disabled:opacity-60"
              disabled={ttUploading || !ttFile}
            >
              {ttUploading ? 'Uploading...' : 'Upload Timetable'}
            </button>
          </form>
          {ttUrl && (
            <div className="mt-4 flex flex-col gap-2">
              <a href={ttUrl} target="_blank" rel="noopener noreferrer" className="text-[#E2231A] hover:text-[#CC1F17] underline font-medium text-sm">View Timetable PDF</a>
              <a href={ttUrl} download className="text-emerald-400 hover:text-emerald-300 underline font-medium text-sm">Download Timetable PDF</a>
            </div>
          )}
        </div>
      </div>

      {/* SOS Reports Section */}
      <div className="mt-8 px-4 sm:px-6 lg:px-8">
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-red-400 leading-tight"><AlertTriangle className="w-5 h-5 flex-shrink-0" /> SOS Reports</h2>
        <div className="bg-dark-card rounded-xl border border-dark-border overflow-x-auto">
          {sosLoading ? (
            <div className="flex items-center gap-2 text-[#A0A0A0] p-6"><Loader2 className="animate-spin" /> Loading...</div>
          ) : sosReports.length === 0 ? (
            <div className="text-[#A0A0A0] p-6">No SOS reports found.</div>
          ) : (
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-dark text-left">
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">User</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Message</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Location</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Time</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {sosReports.map(r => (
                  <tr key={r.id} className="border-b border-dark-border/50 hover:bg-dark-secondary/40 transition-colors">
                    <td className="px-4 py-3 text-white">{r.user_id}</td>
                    <td className="px-4 py-3 text-white max-w-xs truncate">{r.message || <span className="italic text-[#6B6B6B]">(none)</span>}</td>
                    <td className="px-4 py-3 text-white">{r.latitude && r.longitude ? `${r.latitude}, ${r.longitude}` : <span className="text-[#6B6B6B]">N/A</span>}</td>
                    <td className="px-4 py-3 text-white">{new Date(r.timestamp).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${r.status === 'solved' ? 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40' : r.status === 'in-progress' ? 'bg-amber-900/40 text-amber-400 border-amber-700/40' : 'bg-red-900/40 text-red-400 border-red-700/40'}`}>
                        {r.status ? r.status.replace('-', ' ') : 'pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3 flex gap-2">
                      <button onClick={() => handleSOSStatus(r.id, 'in-progress')} className="px-2.5 py-1 bg-amber-600/20 text-amber-400 border border-amber-600/30 rounded-lg hover:bg-amber-600/30 text-xs transition-colors">In Progress</button>
                      <button onClick={() => handleSOSStatus(r.id, 'solved')} className="px-2.5 py-1 bg-emerald-600/20 text-emerald-400 border border-emerald-600/30 rounded-lg hover:bg-emerald-600/30 text-xs transition-colors">Solved</button>
                      <button onClick={() => handleSOSDelete(r.id)} className="px-2.5 py-1 bg-red-600/20 text-red-400 border border-red-600/30 rounded-lg hover:bg-red-600/30 text-xs transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Incident Reports Section */}
      <div className="mt-8 px-4 sm:px-6 lg:px-8">
        <h2 className="text-lg font-bold mb-4 flex items-center gap-2 text-amber-400 leading-tight"><AlertCircle className="w-5 h-5 flex-shrink-0" /> Incident Reports</h2>
        <div className="bg-dark-card rounded-xl border border-dark-border overflow-x-auto">
          {incidentLoading ? (
            <div className="flex items-center gap-2 text-[#A0A0A0] p-6"><Loader2 className="animate-spin" /> Loading...</div>
          ) : incidentReports.length === 0 ? (
            <div className="text-[#A0A0A0] p-6">No incident reports found.</div>
          ) : (
            <table className="min-w-full text-sm">
              <thead>
                <tr className="bg-dark text-left">
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">User</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Type</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Description</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Location</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Time</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Status</th>
                  <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider">Actions</th>
                </tr>
              </thead>
              <tbody>
                {incidentReports.map(r => (
                  <tr key={r.id} className="border-b border-dark-border/50 hover:bg-dark-secondary/40 transition-colors">
                    <td className="px-4 py-3 text-white">{r.user_id}</td>
                    <td className="px-4 py-3 text-white">{r.type}</td>
                    <td className="px-4 py-3 text-white max-w-xs truncate">{r.description}</td>
                    <td className="px-4 py-3 text-white">{r.latitude && r.longitude ? `${r.latitude}, ${r.longitude}` : <span className="text-[#6B6B6B]">N/A</span>}</td>
                    <td className="px-4 py-3 text-white">{new Date(r.timestamp).toLocaleString()}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${r.status === 'solved' ? 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40' : r.status === 'in-progress' ? 'bg-amber-900/40 text-amber-400 border-amber-700/40' : 'bg-red-900/40 text-red-400 border-red-700/40'}`}>
                        {r.status ? r.status.replace('-', ' ') : 'pending'}
                      </span>
                    </td>
                    <td className="px-4 py-3 flex gap-2">
                      <button onClick={() => handleIncidentStatus(r.id, 'in-progress')} className="px-2.5 py-1 bg-amber-600/20 text-amber-400 border border-amber-600/30 rounded-lg hover:bg-amber-600/30 text-xs transition-colors">In Progress</button>
                      <button onClick={() => handleIncidentStatus(r.id, 'solved')} className="px-2.5 py-1 bg-emerald-600/20 text-emerald-400 border border-emerald-600/30 rounded-lg hover:bg-emerald-600/30 text-xs transition-colors">Solved</button>
                      <button onClick={() => handleIncidentDelete(r.id)} className="px-2.5 py-1 bg-red-600/20 text-red-400 border border-red-600/30 rounded-lg hover:bg-red-600/30 text-xs transition-colors"><Trash2 className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
};

export default AdminDashboard;