import React, { useEffect, useState } from 'react';
import { adminSOSAPI } from '../../lib/api';
import type { IncidentReport } from '../../types';
import { Loader2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

const IncidentReports: React.FC = () => {
  const [reports, setReports] = useState<IncidentReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<{ total: number; solved: number; pending: number; inProgress: number }>({ total: 0, solved: 0, pending: 0, inProgress: 0 });

  useEffect(() => {
    const fetchReports = async () => {
      setLoading(true);
      try {
        const data = await adminSOSAPI.getIncidentReports();
        setReports(data);

        const solved = data.filter((r: IncidentReport) => r.status === 'solved').length;
        const inProgress = data.filter((r: IncidentReport) => r.status === 'in-progress').length;
        const pending = data.filter((r: IncidentReport) => !r.status || r.status === 'pending').length;
        setAnalytics({ total: data.length, solved, pending, inProgress });

        // Show success toast if redirected after creation (201)
        if (window.location.hash.includes('incident-success')) {
          toast.success('Incident report created successfully!');
          window.location.hash = '';
        }
      } catch {
        toast.error('Failed to load incident reports');
      } finally {
        setLoading(false);
      }
    };
    fetchReports();
  }, []);

  const handleStatus = async (id: string, status: string) => {
    try {
      await adminSOSAPI.updateIncidentReport(id, status);
      setReports(reports => reports.map(r => r.id === id ? { ...r, status } : r));
      toast.success('Status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };
  const handleDelete = async (id: string) => {
    try {
      await adminSOSAPI.deleteIncidentReport(id);
      setReports(reports => reports.filter(r => r.id !== id));
      toast.success('Deleted');
    } catch {
      toast.error('Failed to delete');
    }
  };

  return (
    <div className="max-w-5xl mx-auto py-8">
      <h1 className="text-xl font-bold mb-6 flex items-center gap-2 text-white"><AlertCircle className="text-amber-400" /> Incident Reports</h1>
      {/* Analytics */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
        <div className="bg-dark-card border border-dark-border rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-white">{analytics.total}</div>
          <div className="text-[#A0A0A0] text-sm leading-relaxed">Total</div>
        </div>
        <div className="bg-emerald-900/40 border border-emerald-700/40 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-emerald-400">{analytics.solved}</div>
          <div className="text-emerald-400 text-sm">Solved</div>
        </div>
        <div className="bg-amber-900/40 border border-amber-700/40 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-amber-400">{analytics.inProgress}</div>
          <div className="text-amber-400 text-sm">In Progress</div>
        </div>
        <div className="bg-red-900/40 border border-red-700/40 rounded-xl p-4 text-center">
          <div className="text-2xl font-bold text-red-400">{analytics.pending}</div>
          <div className="text-red-400 text-sm">Pending</div>
        </div>
      </div>
      {/* Table */}
      <div className="bg-dark-card rounded-xl border border-dark-border p-6 overflow-x-auto">
        {loading ? (
          <div className="flex items-center gap-2 text-[#A0A0A0]"><Loader2 className="animate-spin" /> Loading...</div>
        ) : reports.length === 0 ? (
          <div className="text-[#A0A0A0]">No incident reports found.</div>
        ) : (
          <table className="min-w-full text-sm">
            <thead>
              <tr className="text-left border-b border-dark-border text-xs text-[#A0A0A0] uppercase tracking-wider">
                <th className="py-2">User</th>
                <th className="py-2">Type</th>
                <th className="py-2">Description</th>
                <th className="py-2">Location</th>
                <th className="py-2">Time</th>
                <th className="py-2">Status</th>
                <th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.map(r => (
                <tr key={r.id} className="border-b border-dark-border/50 text-sm text-white hover:bg-dark-secondary/40">
                  <td className="py-2">{r.user_id}</td>
                  <td className="py-2">{r.type}</td>
                  <td className="py-2 max-w-xs truncate">{r.description}</td>
                  <td className="py-2">{r.latitude && r.longitude ? `${r.latitude}, ${r.longitude}` : <span className="text-[#6B6B6B]">N/A</span>}</td>
                  <td className="py-2">{new Date(r.timestamp).toLocaleString()}</td>
                  <td className="py-2">
                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${r.status === 'solved' ? 'bg-emerald-900/40 text-emerald-400' : r.status === 'in-progress' ? 'bg-amber-900/40 text-amber-400' : 'bg-red-900/40 text-red-400'}`}>
                      {r.status ? r.status.replace('-', ' ') : 'pending'}
                    </span>
                  </td>
                  <td className="py-2 flex gap-2">
                    <button onClick={() => handleStatus(r.id, 'in-progress')} className="px-2 py-1 bg-amber-600/20 text-amber-400 border border-amber-600/30 rounded text-xs hover:bg-amber-600/30">In Progress</button>
                    <button onClick={() => handleStatus(r.id, 'solved')} className="px-2 py-1 bg-emerald-600/20 text-emerald-400 border border-emerald-600/30 rounded text-xs hover:bg-emerald-600/30">Solved</button>
                    <button onClick={() => handleDelete(r.id)} className="px-2 py-1 bg-red-600/20 text-red-400 border border-red-600/30 rounded text-xs hover:bg-red-600/30">Delete</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default IncidentReports;
