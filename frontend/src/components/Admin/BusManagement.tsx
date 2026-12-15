import React, { useEffect, useState } from 'react';
import { busAPI, userAPI, routeAPI } from '../../lib/api';
import { UtilizationData } from '../../types';

type BusWithStatus = UtilizationData & { status: string };
import { Loader2, Bus, Trash2, Edit2, Plus } from 'lucide-react';

const BusManagement: React.FC = () => {
  const [buses, setBuses] = useState<BusWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchBuses = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await busAPI.getAdminBuses();
      // Ensure every bus has both busId and id set
      setBuses(data.map((bus: any) => ({ ...bus, busId: bus.busId || bus.id, id: bus.id || bus.busId })));
    } catch {
      setError('Failed to fetch buses.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuses();
    userAPI.getDrivers().then(setDrivers);
    routeAPI.getRoutes({ maxResults: 100 }).then(setRoutes);
  }, []);


  const handleDelete = async (busId: string) => {
    if (!window.confirm('Delete this bus?')) return;
    try {
      await busAPI.deleteBus(busId);
      fetchBuses();
    } catch {
      alert('Failed to delete bus.');
    }
  };

  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({ id: '', busNumber: '', utilization: 0, totalTrips: 0, status: 'active' });
  const [editLoading, setEditLoading] = useState(false);

  const openEditModal = (bus: any) => {
    setShowEditModal(true);
    setEditForm({
      id: bus.busId,
      busNumber: bus.busNumber,
      utilization: bus.utilization,
      totalTrips: bus.totalTrips,
      status: bus.status || 'active',
    });
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setEditLoading(true);
    try {
      await busAPI.updateBus(editForm.id, {
        busNumber: editForm.busNumber,
        utilization: editForm.utilization,
        totalTrips: editForm.totalTrips,
        status: editForm.status,
      });
      setShowEditModal(false);
      fetchBuses();
    } catch {
      alert('Failed to update bus.');
    } finally {
      setEditLoading(false);
    }
  };
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({ busNumber: '', utilization: 0, totalTrips: 0, status: 'active' });
  const [addLoading, setAddLoading] = useState(false);

  const handleAdd = () => {
    setShowAddModal(true);
    setAddForm({ busNumber: '', utilization: 0, totalTrips: 0, status: 'active' });
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddLoading(true);
    try {
      await busAPI.addBus(addForm);
      setShowAddModal(false);
      fetchBuses();
    } catch {
      alert('Failed to add bus.');
    } finally {
      setAddLoading(false);
    }
  };
  const handleStatus = async (busId: string, status: string) => {
    try {
      await busAPI.changeStatus(busId, status);
      fetchBuses();
    } catch {
      alert('Failed to change status.');
    }
  };

  // Assign Driver Modal State
  const [showAssignDriverModal, setShowAssignDriverModal] = useState(false);
  const [assignDriverBusId, setAssignDriverBusId] = useState<string | null>(null);
  const [assignDriverId, setAssignDriverId] = useState('');
  const [assignDriverLoading, setAssignDriverLoading] = useState(false);
  const [drivers, setDrivers] = useState<any[]>([]);

  // Assign Route Modal State
  const [showAssignRouteModal, setShowAssignRouteModal] = useState(false);
  const [assignRouteBusId, setAssignRouteBusId] = useState<string | null>(null);
  const [assignRouteIds, setAssignRouteIds] = useState<string[]>([]);
  const [assignRouteLoading, setAssignRouteLoading] = useState(false);
  const [routes, setRoutes] = useState<any[]>([]);

  // Add Route Modal State
  const [showAddRouteModal, setShowAddRouteModal] = useState(false);
  const [addRouteForm, setAddRouteForm] = useState({
    route_name: '',
    start_location_name: '',
    start_latitude: '',
    start_longitude: '',
    end_location_name: '',
    end_latitude: '',
    end_longitude: '',
    stops: '',
    speed_limit: '',
  });
  const [addRouteLoading, setAddRouteLoading] = useState(false);

  const openAssignDriverModal = (bus: any) => {
    setAssignDriverBusId(bus.id || bus.busId);
    setShowAssignDriverModal(true);
    setAssignDriverId('');
  };

  const openAssignRouteModal = (bus: any) => {
    setAssignRouteBusId(bus.id || bus.busId);
    setShowAssignRouteModal(true);
    setAssignRouteIds(bus.routeIds || []);
  };

  const handleAddRoute = () => {
    setShowAddRouteModal(true);
    setAddRouteForm({
      route_name: '',
      start_location_name: '',
      start_latitude: '',
      start_longitude: '',
      end_location_name: '',
      end_latitude: '',
      end_longitude: '',
      stops: '',
      speed_limit: '',
    });
  };

  const handleAddRouteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddRouteLoading(true);
    try {
      // Prepare payload for backend (prefer names, lat/lon optional)
      const payload: any = {
        route_name: addRouteForm.route_name,
        speed_limit: parseFloat(addRouteForm.speed_limit),
        stops: addRouteForm.stops
          ? addRouteForm.stops.split(',').map(s => s.trim()).filter(Boolean)
          : [],
      };
      if (addRouteForm.start_location_name) payload.start_location_name = addRouteForm.start_location_name;
      if (addRouteForm.end_location_name) payload.end_location_name = addRouteForm.end_location_name;
      if (addRouteForm.start_latitude && addRouteForm.start_longitude) {
        payload.start_latitude = parseFloat(addRouteForm.start_latitude);
        payload.start_longitude = parseFloat(addRouteForm.start_longitude);
      }
      if (addRouteForm.end_latitude && addRouteForm.end_longitude) {
        payload.end_latitude = parseFloat(addRouteForm.end_latitude);
        payload.end_longitude = parseFloat(addRouteForm.end_longitude);
      }
      await routeAPI.addRoute(payload);
      setShowAddRouteModal(false);
      setAddRouteForm({
        route_name: '',
        start_location_name: '',
        start_latitude: '',
        start_longitude: '',
        end_location_name: '',
        end_latitude: '',
        end_longitude: '',
        stops: '',
        speed_limit: '',
      });
      // Refresh routes list
      const updatedRoutes = await routeAPI.getRoutes({ forceRefresh: true, maxResults: 100 });
      setRoutes(updatedRoutes);
    } catch {
      alert('Failed to add route.');
    } finally {
      setAddRouteLoading(false);
    }
  };

  const handleAssignDriverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignDriverBusId || !assignDriverId) return;
    setAssignDriverLoading(true);
    try {
      await busAPI.assignDriver(assignDriverBusId, assignDriverId);
      setShowAssignDriverModal(false);
      fetchBuses();
    } catch {
      alert('Failed to assign driver.');
    } finally {
      setAssignDriverLoading(false);
    }
  };

  // Handler for assign route
  const handleAssignRouteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignRouteBusId || assignRouteIds.length === 0) return;
    setAssignRouteLoading(true);
    try {
      await busAPI.assignRoutes(assignRouteBusId, assignRouteIds);
      setShowAssignRouteModal(false);
      setAssignRouteIds([]);
      fetchBuses();
    } catch {
      alert('Failed to assign routes.');
    } finally {
      setAssignRouteLoading(false);
    }
  };

  // Shared input class
  const inputClass = "w-full bg-dark border border-dark-border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none focus:ring-2 focus:ring-[#E2231A] focus:border-transparent";

  const modals = <>
    {/* Edit Bus Modal */}
    {showEditModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <form onSubmit={handleEditSubmit} className="bg-dark rounded-2xl shadow-2xl p-6 max-w-md w-full border border-dark-border relative animate-fadeIn max-h-[90vh] overflow-y-auto">
          <h2 className="text-lg font-bold text-white mb-4 text-center">Edit Bus</h2>
          <div className="space-y-4">
            <input type="text" required value={editForm.busNumber} onChange={e => setEditForm(f => ({ ...f, busNumber: e.target.value }))} placeholder="Bus Number" className={inputClass} />
            <input type="number" min={0} max={100} step="any" value={editForm.utilization === 0 ? '' : editForm.utilization} onChange={e => { const val = e.target.value; setEditForm(f => ({ ...f, utilization: val === '' ? 0 : parseFloat(val) })); }} placeholder="Utilization (%)" className={inputClass} />
            <input type="number" min={0} value={editForm.totalTrips === 0 ? '' : editForm.totalTrips} onChange={e => { const val = e.target.value; setEditForm(f => ({ ...f, totalTrips: val === '' ? 0 : Number(val) })); }} placeholder="Total Trips" className={inputClass} />
            <select value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))} className={inputClass}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="maintenance">Maintenance</option>
              <option value="delayed">Delayed</option>
            </select>
          </div>
          <div className="flex gap-3 justify-center mt-6">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors" disabled={editLoading}>{editLoading ? <Loader2 className="w-4 h-4 animate-spin inline" /> : 'Update'}</button>
            <button type="button" className="px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors" onClick={() => setShowEditModal(false)} disabled={editLoading}>Cancel</button>
          </div>
        </form>
      </div>
    )}

    {/* Assign Driver Modal */}
    {showAssignDriverModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <form onSubmit={handleAssignDriverSubmit} className="bg-dark rounded-2xl shadow-2xl p-6 max-w-md w-full border border-dark-border relative animate-fadeIn max-h-[90vh] overflow-y-auto">
          <h2 className="text-lg font-bold text-white mb-6 text-center">Assign Driver</h2>
          <div className="mb-6">
            <label className="block text-xs text-[#A0A0A0] uppercase tracking-wider mb-1">Select Driver</label>
            <select required value={assignDriverId} onChange={e => setAssignDriverId(e.target.value)} className={inputClass}>
              <option value="">Select a driver</option>
              {drivers.map(driver => (
                <option key={driver.id} value={driver.id}>{driver.firstName} {driver.lastName} ({driver.email})</option>
              ))}
            </select>
          </div>
          <div className="flex gap-4 justify-center">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors" disabled={assignDriverLoading}>{assignDriverLoading ? <Loader2 className="w-4 h-4 animate-spin inline" /> : 'Assign'}</button>
            <button type="button" className="px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors" onClick={() => setShowAssignDriverModal(false)} disabled={assignDriverLoading}>Cancel</button>
          </div>
        </form>
      </div>
    )}

    {/* Assign Route Modal */}
    {showAssignRouteModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <form onSubmit={handleAssignRouteSubmit} className="bg-dark rounded-2xl shadow-2xl p-6 max-w-md w-full border border-dark-border relative animate-fadeIn max-h-[90vh] overflow-y-auto">
          <h2 className="text-lg font-bold text-white mb-6 text-center">Assign Routes</h2>
          <div className="mb-6">
            <label className="block text-xs text-[#A0A0A0] uppercase tracking-wider mb-1">Select Routes</label>
            <select
              multiple
              required
              value={assignRouteIds}
              onChange={e => {
                const selected = Array.from(e.target.selectedOptions, option => option.value);
                setAssignRouteIds(selected);
              }}
              className={inputClass}
              style={{ minHeight: 120 }}
            >
              {routes.map(route => (
                <option key={route.id} value={route.id}>{route.route_name}</option>
              ))}
            </select>
            <div className="text-xs text-[#6B6B6B] mt-2">Hold Ctrl (Windows) or Cmd (Mac) to select multiple routes.</div>
          </div>
          <div className="flex gap-4 justify-center">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors" disabled={assignRouteLoading}>{assignRouteLoading ? <Loader2 className="w-4 h-4 animate-spin inline" /> : 'Assign'}</button>
            <button type="button" className="px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors" onClick={() => setShowAssignRouteModal(false)} disabled={assignRouteLoading}>Cancel</button>
          </div>
        </form>
      </div>
    )}
    {/* Add Route Modal */}
    {showAddRouteModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <form onSubmit={handleAddRouteSubmit} className="bg-dark rounded-2xl shadow-2xl p-6 max-w-md w-full border border-dark-border relative animate-fadeIn max-h-[90vh] overflow-y-auto">
          <h2 className="text-lg font-bold text-white mb-4 text-center">Add New Route</h2>
          <div className="space-y-4">
            <input type="text" required value={addRouteForm.route_name} onChange={e => setAddRouteForm(f => ({ ...f, route_name: e.target.value }))} placeholder="Route Name" className={inputClass} />
            <input type="text" value={addRouteForm.start_location_name} onChange={e => setAddRouteForm(f => ({ ...f, start_location_name: e.target.value }))} placeholder="Start Location Name (optional)" className={inputClass} />
            <div className="flex gap-2">
              <input type="number" step="any" value={addRouteForm.start_latitude} onChange={e => setAddRouteForm(f => ({ ...f, start_latitude: e.target.value }))} placeholder="Start Latitude (optional)" className={`${inputClass} w-1/2`} />
              <input type="number" step="any" value={addRouteForm.start_longitude} onChange={e => setAddRouteForm(f => ({ ...f, start_longitude: e.target.value }))} placeholder="Start Longitude (optional)" className={`${inputClass} w-1/2`} />
            </div>
            <input type="text" value={addRouteForm.end_location_name} onChange={e => setAddRouteForm(f => ({ ...f, end_location_name: e.target.value }))} placeholder="End Location Name (optional)" className={inputClass} />
            <div className="flex gap-2">
              <input type="number" step="any" value={addRouteForm.end_latitude} onChange={e => setAddRouteForm(f => ({ ...f, end_latitude: e.target.value }))} placeholder="End Latitude (optional)" className={`${inputClass} w-1/2`} />
              <input type="number" step="any" value={addRouteForm.end_longitude} onChange={e => setAddRouteForm(f => ({ ...f, end_longitude: e.target.value }))} placeholder="End Longitude (optional)" className={`${inputClass} w-1/2`} />
            </div>
            <input type="text" value={addRouteForm.stops} onChange={e => setAddRouteForm(f => ({ ...f, stops: e.target.value }))} placeholder="Stops (comma separated names)" className={inputClass} />
            <input type="number" min={1} required value={addRouteForm.speed_limit} onChange={e => setAddRouteForm(f => ({ ...f, speed_limit: e.target.value }))} placeholder="Speed Limit (km/h)" className={inputClass} />
          </div>
          <div className="text-xs text-[#6B6B6B] mt-2">You can provide either location names or coordinates (or both). If both are provided, coordinates will be used directly. Stops should be comma separated names.</div>
          <div className="flex gap-3 justify-center mt-6">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors" disabled={addRouteLoading}>{addRouteLoading ? <Loader2 className="w-4 h-4 animate-spin inline" /> : 'Add Route'}</button>
            <button type="button" className="px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors" onClick={() => setShowAddRouteModal(false)} disabled={addRouteLoading}>Cancel</button>
          </div>
        </form>
      </div>
    )}
    {/* Add Bus Modal */}
    {showAddModal && (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
        <form onSubmit={handleAddSubmit} className="bg-dark rounded-2xl shadow-2xl p-6 max-w-md w-full border border-dark-border relative animate-fadeIn max-h-[90vh] overflow-y-auto">
          <h2 className="text-lg font-bold text-white mb-4 text-center">Add New Bus</h2>
          <div className="space-y-4">
            <input type="text" required value={addForm.busNumber} onChange={e => setAddForm(f => ({ ...f, busNumber: e.target.value }))} placeholder="Bus Number" className={inputClass} />
            <input type="number" min={0} max={100} step="any" value={addForm.utilization === 0 ? '' : addForm.utilization} onChange={e => { const val = e.target.value; setAddForm(f => ({ ...f, utilization: val === '' ? 0 : parseFloat(val) })); }} placeholder="Utilization (%)" className={inputClass} />
            <input type="number" min={0} value={addForm.totalTrips === 0 ? '' : addForm.totalTrips} onChange={e => { const val = e.target.value; setAddForm(f => ({ ...f, totalTrips: val === '' ? 0 : Number(val) })); }} placeholder="Total Trips" className={inputClass} />
            <select value={addForm.status} onChange={e => setAddForm(f => ({ ...f, status: e.target.value }))} className={inputClass}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="maintenance">Maintenance</option>
              <option value="delayed">Delayed</option>
            </select>
          </div>
          <div className="flex gap-3 justify-center mt-6">
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors" disabled={addLoading}>{addLoading ? <Loader2 className="w-4 h-4 animate-spin inline" /> : 'Add Bus'}</button>
            <button type="button" className="px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors" onClick={() => setShowAddModal(false)} disabled={addLoading}>Cancel</button>
          </div>
        </form>
      </div>
    )}
  </>;

  return (
    <div className="min-h-screen bg-dark p-0 sm:p-0 relative">
      {modals}
      <div className="w-full">
        <div className="flex items-center justify-between mb-8 gap-4 flex-wrap px-6 pt-8">
          <h1 className="text-xl font-bold text-white">Bus Management</h1>
          <div className="flex gap-2 flex-wrap">
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white text-sm font-medium transition-colors"
              onClick={handleAdd}
            >
              <Plus className="w-4 h-4 flex-shrink-0" /> Add Bus
            </button>
            <button
              className="flex items-center gap-2 px-4 py-2 rounded-lg border border-dark-border text-white hover:bg-dark-secondary text-sm font-medium transition-colors"
              onClick={handleAddRoute}
            >
              <Plus className="w-4 h-4 flex-shrink-0" /> Add Route
            </button>
          </div>
        </div>
        {loading ? (
          <div className="flex items-center gap-2 text-[#A0A0A0] text-sm px-6"><Loader2 className="w-5 h-5 animate-spin" /> Loading buses...</div>
        ) : error ? (
          <div className="text-red-400 text-sm font-medium px-6">{error}</div>
        ) : (
          <>
            {/* Desktop Table View */}
            <div className="bg-dark-card border border-dark-border rounded-xl overflow-x-auto mx-6 hidden md:block">
              <table className="w-full min-w-[800px] text-sm">
                <thead>
                  <tr className="bg-dark text-left">
                    <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Bus Number</th>
                    <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Driver</th>
                    <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Route</th>
                    <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Utilization</th>
                    <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Total Trips</th>
                    <th className="px-4 py-3 text-xs text-[#A0A0A0] uppercase tracking-wider font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {buses.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="text-center py-8 text-[#A0A0A0] text-sm">No buses found.</td>
                    </tr>
                  ) : (
                    buses.map((bus) => {
                      // ...existing code...
                      let driverName = 'N/A';
                      const driverId = (bus as any).driverId || (bus as any).driver_id;
                      if (driverId) {
                        const driver = drivers.find(d => d.id === driverId);
                        driverName = driver ? `${driver.firstName || driver.name || ''} ${driver.lastName || ''}`.trim() : 'N/A';
                      }
                      // Route names (support multiple routes)
                      let routeNames: string[] = [];
                      if (Array.isArray((bus as any).routeIds) && (bus as any).routeIds.length > 0) {
                        routeNames = ((bus as any).routeIds as string[])
                          .map(rid => {
                            const route = routes.find(r => r.id === rid);
                            return route ? route.route_name || route.name : null;
                          })
                          .filter(Boolean) as string[];
                      } else {
                        const routeId = (bus as any).routeId || (bus as any).route_id;
                        if (routeId) {
                          const route = routes.find(r => r.id === routeId);
                          if (route) routeNames = [route.route_name || route.name];
                        }
                      }
                      return (
                        <tr
                          key={bus.busId}
                          className="border-b border-dark-border/50 hover:bg-dark-secondary/40 transition-colors"
                        >
                          <td className="px-4 py-3 text-white whitespace-nowrap align-middle">
                            <div className="flex items-center gap-3">
                              <Bus className="w-5 h-5 text-[#E2231A] flex-shrink-0" />
                              <span className="font-medium">{bus.busNumber}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <span className="inline-block px-2.5 py-0.5 rounded-full bg-dark-secondary text-white text-xs font-medium">{driverName}</span>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            {routeNames.length > 0 ? (
                              <div className="flex flex-wrap gap-1.5">
                                {routeNames.map((name, idx) => (
                                  <span key={idx} className="inline-block px-2.5 py-0.5 rounded-full bg-dark-secondary text-white text-xs font-medium">{name}</span>
                                ))}
                              </div>
                            ) : (
                              <span className="inline-block px-2.5 py-0.5 rounded-full bg-dark-secondary text-[#6B6B6B] text-xs font-medium">N/A</span>
                            )}
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <div className="w-full bg-dark-secondary rounded-full h-4 flex items-center" style={{ minWidth: 100, position: 'relative' }}>
                              <div
                                className={`h-4 rounded-full flex items-center justify-center ${bus.utilization > 0.8 ? 'bg-emerald-500' :
                                  bus.utilization > 0.6 ? 'bg-amber-500' :
                                    'bg-red-500'
                                  }`}
                                style={{ width: `${bus.utilization * 100}%`, transition: 'width 0.4s' }}
                              >
                                <span className="w-full text-center text-white font-bold text-xs" style={{ whiteSpace: 'nowrap' }}>{Math.round(bus.utilization * 100)}%</span>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-white font-medium whitespace-nowrap align-middle">{bus.totalTrips}</td>
                          <td className="px-4 py-3 align-middle">
                            <div className="flex flex-col gap-1.5 sm:flex-row sm:gap-2 items-stretch sm:items-center">
                              <button
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-lg font-medium text-xs transition-colors"
                                onClick={() => openEditModal(bus)}
                                disabled={!bus.busId}
                              >
                                <Edit2 className="w-3.5 h-3.5 flex-shrink-0" /> Edit
                              </button>
                              <button
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-dark-border text-white hover:bg-dark-secondary rounded-lg font-medium text-xs transition-colors"
                                onClick={() => handleStatus(bus.busId, bus.status === 'active' ? 'inactive' : 'active')}
                                disabled={!bus.busId}
                              >
                                {bus.status === 'active' ? 'Deactivate' : 'Activate'}
                              </button>
                              <button
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-lg font-medium text-xs transition-colors"
                                onClick={() => openAssignDriverModal(bus)}
                              >
                                Assign Driver
                              </button>
                              <button
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-lg font-medium text-xs transition-colors"
                                onClick={() => openAssignRouteModal(bus)}
                              >
                                Assign Route
                              </button>
                              <button
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-red-600/20 text-red-400 border border-red-600/30 hover:bg-red-600/30 rounded-lg font-medium text-xs transition-colors"
                                onClick={() => handleDelete(bus.busId)}
                              >
                                <Trash2 className="w-3.5 h-3.5 flex-shrink-0" /> Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            {/* Mobile Card/List View */}
            <div className="block md:hidden px-4 space-y-4 mb-8 pb-8">
              {buses.length === 0 ? (
                <div className="text-center py-8 text-[#A0A0A0] text-sm">No buses found.</div>
              ) : (
                buses.map(bus => {
                  let driverName = 'N/A';
                  const driverId = (bus as any).driverId || (bus as any).driver_id;
                  if (driverId) {
                    const driver = drivers.find(d => d.id === driverId);
                    driverName = driver ? `${driver.firstName || driver.name || ''} ${driver.lastName || ''}`.trim() : 'N/A';
                  }
                  // Route names (support multiple routes)
                  let routeNames: string[] = [];
                  if (Array.isArray((bus as any).routeIds) && (bus as any).routeIds.length > 0) {
                    routeNames = ((bus as any).routeIds as string[])
                      .map(rid => {
                        const route = routes.find(r => r.id === rid);
                        return route ? route.route_name || route.name : null;
                      })
                      .filter(Boolean) as string[];
                  } else {
                    const routeId = (bus as any).routeId || (bus as any).route_id;
                    if (routeId) {
                      const route = routes.find(r => r.id === routeId);
                      if (route) routeNames = [route.route_name || route.name];
                    }
                  }
                  return (
                    <div key={bus.busId} className="rounded-xl border border-dark-border bg-dark-card p-5 flex flex-col gap-4">
                      <div className="flex items-center gap-3 mb-1 min-h-[2.5rem]">
                        <Bus className="w-6 h-6 text-[#E2231A] flex-shrink-0" />
                        <span className="font-bold text-lg text-white">{bus.busNumber}</span>
                        <span className="ml-auto px-2.5 py-0.5 rounded-full bg-dark-secondary text-white text-xs font-medium">{driverName}</span>
                      </div>
                      <div className="flex items-center gap-2 text-sm text-white font-medium flex-wrap">
                        {routeNames.length > 0 ? (
                          routeNames.map((name, idx) => (
                            <span key={idx} className="px-2.5 py-0.5 rounded-full bg-dark-secondary text-white text-xs font-medium">{name}</span>
                          ))
                        ) : (
                          <span className="px-2.5 py-0.5 rounded-full bg-dark-secondary text-[#6B6B6B] text-xs font-medium">N/A</span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 mt-1">
                        <span
                          className={`px-2.5 py-0.5 rounded-full font-semibold text-xs border text-white ${bus.utilization > 0.8 ? 'bg-emerald-900/40 border-emerald-700/40 text-emerald-400' :
                            bus.utilization > 0.6 ? 'bg-amber-900/40 border-amber-700/40 text-amber-400' :
                              'bg-red-900/40 border-red-700/40 text-red-400'
                            }`}
                        >
                          {Math.round(bus.utilization * 100)}% Utilization
                        </span>
                        <span className="ml-auto text-sm font-medium text-white">
                          <span className="text-[#6B6B6B]">Trips:</span> {bus.totalTrips}
                        </span>

                      </div>
                      <div className="flex flex-col gap-2 mt-2">
                        <button
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-lg font-medium text-sm transition-colors"
                          onClick={() => openEditModal(bus)}
                        >
                          <Edit2 className="w-4 h-4 flex-shrink-0" /> Edit
                        </button>
                        <button
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-dark-border text-white hover:bg-dark-secondary rounded-lg font-medium text-sm transition-colors"
                          onClick={() => handleStatus(bus.busId, bus.status === 'active' ? 'inactive' : 'active')}
                        >
                          {bus.status === 'active' ? 'Deactivate' : 'Activate'}
                        </button>
                        <button
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-lg font-medium text-sm transition-colors"
                          onClick={() => openAssignDriverModal(bus)}
                        >
                          Assign Driver
                        </button>
                        <button
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-lg font-medium text-sm transition-colors"
                          onClick={() => openAssignRouteModal(bus)}
                        >
                          Assign Route
                        </button>
                        <button
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-red-600/20 text-red-400 border border-red-600/30 hover:bg-red-600/30 rounded-lg font-medium text-sm transition-colors"
                          onClick={() => handleDelete(bus.busId)}
                        >
                          <Trash2 className="w-4 h-4 flex-shrink-0" /> Delete
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default BusManagement;
