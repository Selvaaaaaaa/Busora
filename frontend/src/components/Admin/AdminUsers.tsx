import React, { useEffect, useState } from 'react';
import api, { userAPI } from '../../lib/api';
import { User } from '../../types';
import { Loader2, Trash2, UserCheck, UserX, Ban, ShieldCheck } from 'lucide-react';

import { API_BASE_URL as API } from '../../config';

const roleOptions = [
  { value: 'user', label: 'User' },
  { value: 'admin', label: 'Admin' },
  { value: 'driver', label: 'Driver' },
];

const AdminUsers: React.FC = () => {
  // Add User modal state
  const [addModal, setAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    phone: '',
    role: 'user',
  });
  const [addLoading, setAddLoading] = useState(false);
  const [addError, setAddError] = useState('');
  const handleAddChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setAddForm(f => ({ ...f, [name]: value }));
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddLoading(true);
    setAddError('');
    try {
      // Send all required fields
      const res = await api.post(`${API}/users`, addForm);
      setUsers(users => [...users, res.data]);
      setAddModal(false);
      setAddForm({ firstName: '', lastName: '', email: '', password: '', phone: '', role: 'user' });
    } catch (err: any) {
      const detail = err?.response?.data?.detail;
      setAddError(typeof detail === 'string' ? detail : 'Check the user details and try again.');
    } finally {
      setAddLoading(false);
    }
  };
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  // Modal state
  const [modal, setModal] = useState<null | { id: string; newRole: User['role']; oldRole: User['role']; name: string }>(null);
  // Block/unblock loading
  const [blockLoading, setBlockLoading] = useState<string | null>(null);
  // Block/unblock user
  const handleBlock = async (id: string, blocked: boolean) => {
    setBlockLoading(id);
    try {
      await api.patch(`${API}/users/${id}/block`, null, { params: { block: !blocked } });
      setUsers(users => users.map(u => u.id === id ? { ...u, blocked: !blocked } : u));
    } catch {
      alert('Failed to update block status.');
    } finally {
      setBlockLoading(null);
    }
  };

  const fetchUsers = async () => {
    setLoading(true);
    setError('');
    try {
      setUsers(await userAPI.listUsers());
    } catch {
      setError('Failed to fetch users.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this user?')) return;
    setActionLoading(id);
    try {
      await api.delete(`${API}/users/${id}`);
      setUsers(users => users.filter(u => u.id !== id));
    } catch {
      alert('Failed to delete user.');
    } finally {
      setActionLoading(null);
    }
  };

  // Show modal instead of direct change
  const handleRole = (id: string, role: string) => {
    const user = users.find(u => u.id === id);
    if (!user || user.role === role) return;
    setModal({ id, newRole: role as User['role'], oldRole: user.role, name: user.firstName + ' ' + user.lastName });
  };

  // Confirm role change from modal
  const confirmRoleChange = async () => {
    if (!modal) return;
    setActionLoading(modal.id);
    try {
      await api.patch(`${API}/users/${modal.id}/role`, null, { params: { role: modal.newRole } });
      setUsers(users => users.map(u => u.id === modal.id ? { ...u, role: modal.newRole } : u));
      setModal(null);
    } catch {
      alert('Failed to update user role.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleVerifyDriver = async (id: string, verified: boolean) => {
    setActionLoading(id);
    try {
      await api.patch(`${API}/users/${id}/verify-driver`, null, { params: { verified } });
      setUsers(users => users.map(u => u.id === id ? { ...u, driverVerified: verified } : u));
    } catch {
      alert('Failed to update driver verification.');
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="min-h-screen bg-dark p-4 sm:p-8 relative">
      {/* Role change confirmation modal */}
      {modal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-dark rounded-2xl shadow-2xl p-8 max-w-md w-full border border-dark-border relative animate-fadeIn">
            <div className="flex flex-col items-center gap-4">
              <div className="bg-dark-secondary text-[#E2231A] rounded-full p-3 mb-2">
                <UserCheck className="w-8 h-8 flex-shrink-0" />
              </div>
              <h2 className="text-xl font-bold text-white text-center">Change Role?</h2>
              <p className="text-white text-center text-sm">Are you sure you want to change <span className="font-semibold text-[#E2231A]">{modal.name}</span>&apos;s role from <span className="font-semibold text-amber-400">{modal.oldRole}</span> to <span className="font-semibold text-emerald-400">{modal.newRole}</span>?</p>
              <div className="flex gap-4 mt-4">
                <button
                  className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors"
                  onClick={confirmRoleChange}
                  disabled={actionLoading === modal.id}
                >
                  {actionLoading === modal.id ? <Loader2 className="w-4 h-4 animate-spin inline flex-shrink-0" /> : 'Yes, Change'}
                </button>
                <button
                  className="px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors"
                  onClick={() => setModal(null)}
                  disabled={actionLoading === modal.id}
                >Cancel</button>
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="max-w-6xl mx-auto">
        {/* Add User Button */}
        <div className="flex justify-end mb-6">
          <button
            className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors"
            onClick={() => setAddModal(true)}
          >+ Add User</button>
        </div>
        {/* Add User Modal */}
        {addModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-dark rounded-2xl shadow-2xl p-8 max-w-md w-full border border-dark-border relative animate-fadeIn">
              <h2 className="text-lg font-bold text-white mb-4 text-center">Add New User</h2>
              <form onSubmit={handleAddUser} className="flex flex-col gap-4">
                <input name="firstName" value={addForm.firstName} onChange={handleAddChange} placeholder="First Name" className="w-full bg-dark border border-dark-border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#E2231A] focus:border-transparent" required />
                <input name="lastName" value={addForm.lastName} onChange={handleAddChange} placeholder="Last Name" className="w-full bg-dark border border-dark-border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#E2231A] focus:border-transparent" required />
                <input name="email" value={addForm.email} onChange={handleAddChange} placeholder="Email" className="w-full bg-dark border border-dark-border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#E2231A] focus:border-transparent" type="email" required />
                <input name="password" value={addForm.password} onChange={handleAddChange} placeholder="Password" className="w-full bg-dark border border-dark-border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#E2231A] focus:border-transparent" type="password" required />
                <input name="phone" value={addForm.phone} onChange={handleAddChange} placeholder="Phone" className="w-full bg-dark border border-dark-border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#E2231A] focus:border-transparent" required />
                <select name="role" value={addForm.role} onChange={handleAddChange} className="w-full bg-dark border border-dark-border rounded-lg px-4 py-2.5 text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#E2231A] focus:border-transparent" required>
                  {roleOptions.map(opt => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>
                {addError && <div className="text-red-400 text-sm text-center">{addError}</div>}
                <div className="flex gap-4 mt-2 justify-center">
                  <button type="submit" className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors" disabled={addLoading}>
                    {addLoading ? <Loader2 className="w-4 h-4 animate-spin inline flex-shrink-0" /> : 'Add User'}
                  </button>
                  <button type="button" className="px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors" onClick={() => setAddModal(false)} disabled={addLoading}>Cancel</button>
                </div>
              </form>
            </div>
          </div>
        )}
        <h1 className="text-xl font-bold mb-8 text-white">User Management</h1>
        {loading ? (
          <div className="flex items-center gap-2 text-[#A0A0A0] text-sm"><Loader2 className="w-5 h-5 animate-spin flex-shrink-0" /> Loading users...</div>
        ) : error ? (
          <div className="text-red-400 text-sm font-medium">{error}</div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="hidden md:block w-full">
              <div className="bg-dark-card border border-dark-border rounded-xl overflow-x-auto">
                <table className="w-full min-w-[900px] text-sm">
                  <thead>
                    <tr className="bg-dark text-left">
                      <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Name</th>
                      <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Email</th>
                      <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Driver Verified</th>
                      <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Role</th>
                      <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b border-dark-border/50 hover:bg-dark-secondary/40 transition-colors">
                        <td className="px-4 py-3 text-white whitespace-nowrap align-middle">
                          <div className="flex items-center gap-3">
                            <span className="flex items-center justify-center w-9 h-9 rounded-full text-sm font-bold bg-dark-secondary text-white select-none">
                              {user.firstName?.[0]?.toUpperCase()}{user.lastName?.[0]?.toUpperCase()}
                            </span>
                            <span className="font-medium text-white">{user.firstName} {user.lastName}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-white align-middle">{user.email}</td>
                        <td className="px-4 py-3 align-middle">
                          <select
                            value={user.role}
                            onChange={e => handleRole(user.id, e.target.value)}
                            className="rounded-lg px-3 py-1.5 border border-dark-border bg-dark text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#E2231A]"
                            disabled={actionLoading === user.id}
                          >
                            {roleOptions.map(opt => (
                              <option key={opt.value} value={opt.value}>{opt.label}</option>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-3 align-middle">
                          {user.role === 'driver' ? (
                            <button
                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${user.driverVerified ? 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40' : 'bg-amber-900/40 text-amber-400 border-amber-700/40'}`}
                              onClick={() => handleVerifyDriver(user.id, !user.driverVerified)}
                              disabled={actionLoading === user.id}
                            >
                              {user.driverVerified ? <UserCheck className="w-3.5 h-3.5 flex-shrink-0" /> : <UserX className="w-3.5 h-3.5 flex-shrink-0" />}
                              {user.driverVerified ? 'Verified' : 'Not Verified'}
                            </button>
                          ) : (
                            <span className="text-[#6B6B6B] text-xs">N/A</span>
                          )}
                        </td>
                        <td className="px-4 py-3 align-middle">
                          <div className="flex gap-2">
                            <button
                              className={`px-3 py-1.5 rounded-lg bg-red-600/20 text-red-400 border border-red-600/30 hover:bg-red-600/30 font-medium flex items-center gap-1 text-xs transition-colors ${actionLoading === user.id ? 'opacity-50' : ''}`}
                              onClick={() => handleDelete(user.id)}
                              disabled={actionLoading === user.id}
                            >
                              <Trash2 className="w-3.5 h-3.5 flex-shrink-0" /> Delete
                            </button>
                            <button
                              className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1 text-xs border transition-colors ${user.blocked ? 'bg-amber-600/20 text-amber-400 border-amber-600/30 hover:bg-amber-600/30' : 'bg-emerald-600/20 text-emerald-400 border-emerald-600/30 hover:bg-emerald-600/30'} ${blockLoading === user.id ? 'opacity-50' : ''}`}
                              onClick={() => handleBlock(user.id, !!user.blocked)}
                              disabled={blockLoading === user.id}
                            >
                              {blockLoading === user.id ? <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" /> : user.blocked ? <Ban className="w-3.5 h-3.5 flex-shrink-0" /> : <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />}
                              {user.blocked ? 'Unblock' : 'Block'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            {/* Mobile Card/List View */}
            <div className="block md:hidden px-1 space-y-4 mb-8 pb-8">
              {users.map(user => (
                <div key={user.id} className="rounded-xl border border-dark-border bg-dark-card p-5 flex flex-col gap-4">
                  <div className="flex items-center gap-3 mb-1 min-h-[2.5rem]">
                    <span className="flex items-center justify-center w-10 h-10 rounded-full text-sm font-bold bg-dark-secondary text-white select-none">
                      {user.firstName?.[0]?.toUpperCase()}{user.lastName?.[0]?.toUpperCase()}
                    </span>
                    {user.role === 'driver' ? (
                      <button
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${user.driverVerified ? 'bg-emerald-900/40 text-emerald-400 border-emerald-700/40' : 'bg-amber-900/40 text-amber-400 border-amber-700/40'}`}
                        onClick={() => handleVerifyDriver(user.id, !user.driverVerified)}
                        disabled={actionLoading === user.id}
                      >
                        {user.driverVerified ? <UserCheck className="w-3.5 h-3.5 flex-shrink-0" /> : <UserX className="w-3.5 h-3.5 flex-shrink-0" />}
                        {user.driverVerified ? 'Verified' : 'Not Verified'}
                      </button>
                    ) : (
                      <span className="text-[#6B6B6B] text-xs">N/A</span>
                    )}
                    <span className="font-bold text-lg text-white">{user.firstName} {user.lastName}</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-dark-secondary text-white text-xs font-medium flex items-center w-fit">{user.email}</span>
                  <div className="flex items-center gap-2 text-sm text-white font-medium flex-wrap mt-1">
                    <select
                      value={user.role}
                      onChange={e => handleRole(user.id, e.target.value)}
                      className="rounded-lg px-3 py-1.5 border border-dark-border bg-dark text-white text-sm focus:outline-none focus:ring-2 focus:ring-[#E2231A]"
                      disabled={actionLoading === user.id}
                    >
                      {roleOptions.map(opt => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-3 mt-2">
                    <button
                      className={`px-3 py-1.5 rounded-lg bg-red-600/20 text-red-400 border border-red-600/30 hover:bg-red-600/30 font-medium flex items-center gap-1 text-xs transition-colors ${actionLoading === user.id ? 'opacity-50' : ''}`}
                      onClick={() => handleDelete(user.id)}
                      disabled={actionLoading === user.id}
                    >
                      <Trash2 className="w-3.5 h-3.5 flex-shrink-0" /> Delete
                    </button>
                    <button
                      className={`px-3 py-1.5 rounded-lg font-medium flex items-center gap-1 text-xs border transition-colors ${user.blocked ? 'bg-amber-600/20 text-amber-400 border-amber-600/30 hover:bg-amber-600/30' : 'bg-emerald-600/20 text-emerald-400 border-emerald-600/30 hover:bg-emerald-600/30'} ${blockLoading === user.id ? 'opacity-50' : ''}`}
                      onClick={() => handleBlock(user.id, !!user.blocked)}
                      disabled={blockLoading === user.id}
                    >
                      {blockLoading === user.id ? <Loader2 className="w-3.5 h-3.5 animate-spin flex-shrink-0" /> : user.blocked ? <Ban className="w-3.5 h-3.5 flex-shrink-0" /> : <ShieldCheck className="w-3.5 h-3.5 flex-shrink-0" />}
                      {user.blocked ? 'Unblock' : 'Block'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default AdminUsers;
