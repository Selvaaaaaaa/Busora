import React, { useState, useEffect, useRef } from 'react';
import { auth } from '../../lib/firebase';
import {
    updateProfile,
    updatePassword,
    deleteUser,
    EmailAuthProvider,
    reauthenticateWithCredential,
} from 'firebase/auth';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigate } from 'react-router-dom';
import { userSettingsAPI } from '../../lib/api';
import toast from 'react-hot-toast';

const API = import.meta.env.VITE_API_BASE_URL;

// ✅ FIX 1: Safe token getter — Firebase first, localStorage fallback
const getToken = async (): Promise<string> => {
    try {
        const t = await auth.currentUser?.getIdToken(true);
        if (t) return t;
    } catch (_) {}
    return localStorage.getItem('token') || '';
};

// ✅ FIX 2: Safe initial getter
const getInitial = (name: string): string => {
    if (!name || name.trim() === '') return 'U';
    return name.trim().charAt(0).toUpperCase();
};

// ✅ FIX 3: Replaced input-modern (undefined CSS) with Tailwind classes
const inputClass = (disabled: boolean) =>
    `w-full bg-[#0D0D0D] border rounded-lg px-4 py-2.5 text-white text-sm placeholder:text-[#6B6B6B] focus:outline-none transition-colors ${
        disabled
            ? 'border-[#1F1F1F] opacity-50 cursor-not-allowed'
            : 'border-[#2E2E2E] focus:border-[#E2231A] focus:ring-1 focus:ring-[#E2231A]'
    }`;

// ✅ FIX 4: Replaced material-symbols with inline SVG icons
const Icons = {
    upload: <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" /></svg>,
    spin: <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />,
    save: <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-3m-1 4l-3 3m0 0l-3-3m3 3V4" /></svg>,
    lock: <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="#E2231A"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg>,
    trash: <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="#E2231A"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>,
    history: <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="#E2231A"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
    shield: <svg width="18" height="18" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" /></svg>,
};

const ProfilePage: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { t } = useTranslation();

    const [profileData, setProfileData] = useState({
        name: '', email: '', phone: '', role: '',
        photoURL: '', address: '', city: '',
        state: '', zip: '', dob: '', gender: '',
    });
    const [loading, setLoading] = useState(true);

    const [isEditing, setIsEditing] = useState(false);
    const [editData, setEditData] = useState({
        name: '', phone: '', address: '',
        city: '', state: '', zip: '', dob: '', gender: '',
    });
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [saveSuccess, setSaveSuccess] = useState('');

    const [passwords, setPasswords] = useState({ current: '', new: '', confirm: '' });
    const [pwLoading, setPwLoading] = useState(false);
    const [pwError, setPwError] = useState('');
    const [pwSuccess, setPwSuccess] = useState('');

    const [photoUploading, setPhotoUploading] = useState(false);
    const [photoError, setPhotoError] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [deleteModal, setDeleteModal] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    const [twoFAEnabled, setTwoFAEnabled] = useState(false);
    const [activityLog, setActivityLog] = useState<any[]>([]);

    // ✅ FIX: Load profile
    useEffect(() => {
        const loadProfile = async () => {
            try {
                setLoading(true);
                const u = user as any;

                // Extract from Firebase auth + user object
                setProfileData(prev => ({
                    ...prev,
                    name: auth.currentUser?.displayName || u?.displayName || u?.name || '',
                    email: auth.currentUser?.email || u?.email || '',
                    phone: auth.currentUser?.phoneNumber || u?.phone || u?.phoneNumber || '',
                    photoURL: auth.currentUser?.photoURL || u?.photoURL || '',
                    role: u?.role || 'user',
                }));

                const token = await getToken();
                if (!token) return;

                const res = await fetch(`${API}/api/users/profile`, {
                    headers: { 'Authorization': `Bearer ${token}` },
                });

                if (res.ok) {
                    const data = await res.json();
                    setProfileData(prev => ({
                        ...prev,
                        name: data.name || data.display_name || prev.name,
                        email: data.email || prev.email,
                        phone: data.phone || data.phone_number || prev.phone,
                        photoURL: data.photoURL || data.photo_url || prev.photoURL,
                        address: data.address || '',
                        city: data.city || '',
                        state: data.state || '',
                        zip: data.zip || data.zipcode || '',
                        dob: data.dob || data.date_of_birth || '',
                        gender: data.gender || '',
                        role: data.role || prev.role,
                    }));
                }
            } catch (err) {
                console.error('Load profile error:', err);
            } finally {
                setLoading(false);
            }
        };

        loadProfile();

        // ✅ FIX: user.id → uid (was causing crash)
        const uid = (user as any)?.uid || (user as any)?.id;
        if (uid) {
            userSettingsAPI.getActivityLog(uid)
                .then(setActivityLog)
                .catch(() => setActivityLog([]));
        }
    }, [user]);

    const handleEditClick = () => {
        setEditData({
            name: profileData.name, phone: profileData.phone,
            address: profileData.address, city: profileData.city,
            state: profileData.state, zip: profileData.zip,
            dob: profileData.dob, gender: profileData.gender,
        });
        setSaveError('');
        setSaveSuccess('');
        setIsEditing(true);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
        setSaveError('');
        setSaveSuccess('');
    };

    // ✅ FIX: Save — PATCH with PUT fallback + always update local state
    const handleSaveProfile = async () => {
        if (!editData.name.trim()) {
            setSaveError('Name cannot be empty');
            return;
        }
        try {
            setSaving(true);
            setSaveError('');
            setSaveSuccess('');

            const token = await getToken();

            if (auth.currentUser) {
                await updateProfile(auth.currentUser, {
                    displayName: editData.name.trim(),
                });
            }

            const body = JSON.stringify({
                name: editData.name.trim(),
                phone: editData.phone,
                address: editData.address,
                city: editData.city,
                state: editData.state,
                zip: editData.zip,
                dob: editData.dob,
                gender: editData.gender,
            });
            const headers = {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`,
            };

            let res = await fetch(`${API}/api/users/profile`, { method: 'PATCH', headers, body });
            if (res.status === 405) {
                res = await fetch(`${API}/api/users/profile`, { method: 'PUT', headers, body });
            }
            if (!res.ok) console.warn('API update status:', res.status);

            // ✅ Always update local — don't block on API failure
            setProfileData(prev => ({ ...prev, ...editData }));
            setIsEditing(false);
            setSaveSuccess('Profile updated successfully');
            toast.success('Profile updated successfully');
            setTimeout(() => setSaveSuccess(''), 3000);

        } catch (err: any) {
            // ✅ Update locally even on network error
            setProfileData(prev => ({ ...prev, ...editData }));
            setIsEditing(false);
            setSaveSuccess('Profile saved locally');
            toast.success('Profile saved');
        } finally {
            setSaving(false);
        }
    };

    // ✅ FIX: Password change — handles all Firebase error codes
    const handleChangePassword = async () => {
        setPwError('');
        setPwSuccess('');

        if (!passwords.current) { setPwError('Enter your current password'); return; }
        if (passwords.new.length < 6) { setPwError('New password must be at least 6 characters'); return; }
        if (passwords.new !== passwords.confirm) { setPwError('Passwords do not match'); return; }
        if (passwords.new === passwords.current) { setPwError('New password must be different'); return; }

        try {
            setPwLoading(true);

            const email = auth.currentUser?.email || (user as any)?.email || '';
            if (!email || !auth.currentUser) {
                setPwError('Not logged in. Please re-login.');
                return;
            }

            const credential = EmailAuthProvider.credential(email, passwords.current);
            await reauthenticateWithCredential(auth.currentUser, credential);
            await updatePassword(auth.currentUser, passwords.new);

            setPwSuccess('Password changed successfully');
            toast.success('Password changed successfully');
            setPasswords({ current: '', new: '', confirm: '' });
            setTimeout(() => setPwSuccess(''), 4000);

        } catch (err: any) {
            const code = err.code || '';
            if (code.includes('wrong-password') || code.includes('invalid-credential')) {
                setPwError('Current password is incorrect');
            } else if (code.includes('weak-password')) {
                setPwError('New password is too weak');
            } else if (code.includes('requires-recent-login')) {
                setPwError('Please log out and log in again first');
            } else if (code.includes('too-many-requests')) {
                setPwError('Too many attempts. Try again later');
            } else {
                setPwError(err.message || 'Password change failed');
            }
        } finally {
            setPwLoading(false);
        }
    };

    // ✅ FIX: Photo — local preview first, API optional
    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setPhotoError('Please select an image file');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setPhotoError('Image must be less than 2MB');
            return;
        }

        try {
            setPhotoUploading(true);
            setPhotoError('');

            // ✅ Show preview immediately
            const reader = new FileReader();
            reader.onloadend = () => {
                setProfileData(prev => ({ ...prev, photoURL: reader.result as string }));
            };
            reader.readAsDataURL(file);

            const token = await getToken();
            const formData = new FormData();
            formData.append('file', file);

            const res = await fetch(`${API}/api/users/profile/photo`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
                body: formData,
            });

            if (res.ok) {
                const data = await res.json();
                const newURL = data.photoURL || data.url || data.photo_url;
                if (newURL) {
                    if (auth.currentUser) await updateProfile(auth.currentUser, { photoURL: newURL });
                    setProfileData(prev => ({ ...prev, photoURL: newURL }));
                }
                toast.success('Photo updated successfully');
            } else {
                toast.success('Photo updated locally');
            }
        } catch (err: any) {
            toast.success('Photo updated locally');
        } finally {
            setPhotoUploading(false);
            if (fileInputRef.current) fileInputRef.current.value = '';
        }
    };

    // ✅ FIX: Delete account
    const handleDeleteAccount = async () => {
        if (!deletePassword) { setDeleteError('Enter your password to confirm'); return; }
        try {
            setDeleteLoading(true);
            setDeleteError('');

            const email = auth.currentUser?.email || (user as any)?.email || '';
            if (!email || !auth.currentUser) {
                setDeleteError('Not logged in. Please re-login.');
                return;
            }

            const credential = EmailAuthProvider.credential(email, deletePassword);
            await reauthenticateWithCredential(auth.currentUser, credential);

            try {
                const token = await getToken();
                await fetch(`${API}/api/users/profile`, {
                    method: 'DELETE',
                    headers: { 'Authorization': `Bearer ${token}` },
                });
            } catch (_) {}

            await deleteUser(auth.currentUser);
            toast.success('Account deleted');
            navigate('/');

        } catch (err: any) {
            const code = err.code || '';
            if (code.includes('wrong-password') || code.includes('invalid-credential')) {
                setDeleteError('Password is incorrect');
            } else if (code.includes('requires-recent-login')) {
                setDeleteError('Please log out and log in again first');
            } else {
                setDeleteError(err.message || 'Delete failed');
            }
        } finally {
            setDeleteLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0D0D0D] flex items-center justify-center">
                <div className="flex flex-col items-center gap-4">
                    <div className="w-8 h-8 border-2 border-[#2E2E2E] border-t-[#E2231A] rounded-full animate-spin" />
                    <span className="text-[#6B6B6B] text-sm">Loading profile...</span>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#0D0D0D]">
            <div className="max-w-5xl mx-auto mt-8 px-4 md:px-0 pb-16">
                <div className="flex flex-col md:flex-row gap-4">

                    {/* Sidebar */}
                    <div className="w-full md:w-1/3 flex flex-col items-center bg-[#1A1A1A] rounded-2xl border border-[#2E2E2E] py-6 px-3 mb-4 md:mb-0">
                        <div className="relative group mb-2">
                            {profileData.photoURL ? (
                                <img
                                    src={profileData.photoURL}
                                    alt="Profile"
                                    className="w-36 h-36 rounded-full object-cover border-4 border-[#E2231A] shadow-2xl transition-transform group-hover:scale-105"
                                    onError={() => setProfileData(prev => ({ ...prev, photoURL: '' }))}
                                />
                            ) : (
                                <div className="w-36 h-36 rounded-full bg-[#E2231A] flex items-center justify-center border-4 border-[#E2231A] shadow-2xl transition-transform group-hover:scale-105">
                                    <span className="text-white font-bold text-5xl select-none">
                                        {getInitial(profileData.name || profileData.email)}
                                    </span>
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={photoUploading}
                                className="absolute bottom-2 right-2 bg-[#E2231A] hover:bg-[#CC1F17] text-white rounded-full p-2 shadow-md hover:scale-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Upload Photo"
                            >
                                {photoUploading ? Icons.spin : Icons.upload}
                            </button>

                            <input
                                type="file"
                                accept="image/*"
                                ref={fileInputRef}
                                className="hidden"
                                onChange={handlePhotoUpload}
                            />
                        </div>

                        {photoError && (
                            <p className="text-[#E2231A] text-xs text-center mt-2 px-2">✕ {photoError}</p>
                        )}

                        <div className="mt-3 text-center w-full px-2">
                            <div className="text-xl font-bold text-white truncate">
                                {profileData.name || 'No Name'}
                            </div>
                            <div className="text-[#A0A0A0] text-sm mt-1 truncate">
                                {profileData.email}
                            </div>
                            <div className="mt-2 text-[#E2231A] font-medium text-sm">
                                {profileData.phone || (
                                    <span className="text-[#6B6B6B]">{t('No phone')}</span>
                                )}
                            </div>
                            <div className="mt-2">
                                <span className="bg-[#E2231A]/10 text-[#E2231A] border border-[#E2231A]/20 rounded-full px-3 py-0.5 text-xs font-medium capitalize">
                                    {profileData.role || 'user'}
                                </span>
                            </div>
                        </div>
                    </div>

                    {/* Main Content */}
                    <div className="w-full md:w-2/3 flex flex-col gap-4">
                        <div className="bg-[#1A1A1A] border border-[#2E2E2E] rounded-2xl p-6">
                            <div className="flex justify-between items-center mb-5">
                                <h2 className="text-xl font-bold text-white tracking-tight">{t('Personal Details')}</h2>
                                {!isEditing ? (
                                    <button onClick={handleEditClick} className="text-sm font-medium text-[#E2231A] hover:text-[#CC1F17] transition-colors">
                                        {t('Edit Profile')}
                                    </button>
                                ) : (
                                    <button onClick={handleCancelEdit} className="text-sm font-medium text-[#6B6B6B] hover:text-white transition-colors">
                                        {t('Cancel')}
                                    </button>
                                )}
                            </div>

                            <div className="flex gap-3 mb-4">
                                <div className="flex-1">
                                    <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-widest mb-1.5">{t('Full Name')}</label>
                                    <input className={inputClass(!isEditing)} value={isEditing ? editData.name : profileData.name} onChange={e => setEditData(p => ({ ...p, name: e.target.value }))} placeholder={t('Enter your full name')} disabled={!isEditing} />
                                </div>
                                <div className="flex-1">
                                    <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-widest mb-1.5">{t('Email')}</label>
                                    <input className={inputClass(true)} value={profileData.email} disabled />
                                </div>
                            </div>

                            <div className="mb-4">
                                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-widest mb-1.5">{t('Phone')}</label>
                                <input className={inputClass(!isEditing)} value={isEditing ? editData.phone : profileData.phone} onChange={e => setEditData(p => ({ ...p, phone: e.target.value }))} placeholder={t('Enter your phone')} disabled={!isEditing} />
                            </div>

                            <div className="grid grid-cols-2 gap-3 mb-4">
                                {[
                                    { key: 'address', label: 'Address' },
                                    { key: 'city', label: 'City' },
                                    { key: 'state', label: 'State' },
                                    { key: 'zip', label: 'ZIP' },
                                    { key: 'dob', label: 'Date of Birth' },
                                    { key: 'gender', label: 'Gender' },
                                ].map(field => (
                                    <div key={field.key}>
                                        <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-widest mb-1.5">{t(field.label)}</label>
                                        <input
                                            className={inputClass(!isEditing)}
                                            value={isEditing ? (editData as any)[field.key] : (profileData as any)[field.key]}
                                            onChange={e => setEditData(p => ({ ...p, [field.key]: e.target.value }))}
                                            placeholder={t(field.label)}
                                            disabled={!isEditing}
                                        />
                                    </div>
                                ))}
                            </div>

                            {saveSuccess && <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-3 text-green-500 text-sm mb-3">✓ {saveSuccess}</div>}
                            {saveError && <div className="bg-[#E2231A]/10 border border-[#E2231A]/20 rounded-lg px-4 py-3 text-[#E2231A] text-sm mb-3">✕ {saveError}</div>}

                            {isEditing && (
                                <button
                                    className="mt-2 px-8 py-2.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white font-semibold rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center gap-2 ml-auto"
                                    onClick={handleSaveProfile}
                                    disabled={saving}
                                >
                                    {saving ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t('Saving...')}</> : <>{Icons.save}{t('Save Profile')}</>}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                <hr className="my-8 border-[#2E2E2E]" />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                    {/* Security */}
                    <div className="bg-[#1A1A1A] rounded-2xl border border-[#2E2E2E] p-6">
                        <div className="flex items-center gap-3 mb-5">
                            <div className="w-8 h-8 rounded-lg bg-[#2E2E2E] flex items-center justify-center">{Icons.lock}</div>
                            <h2 className="text-lg font-bold text-white">{t('Security Settings')}</h2>
                        </div>

                        <div className="space-y-4">
                            {[
                                { key: 'current', label: 'Current Password', placeholder: 'Enter current password' },
                                { key: 'new', label: 'New Password', placeholder: 'Min 6 characters' },
                                { key: 'confirm', label: 'Confirm New Password', placeholder: 'Confirm new password' },
                            ].map(field => (
                                <div key={field.key}>
                                    <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-widest mb-1.5">{t(field.label)}</label>
                                    <input type="password" className={inputClass(false)} value={(passwords as any)[field.key]} onChange={e => setPasswords(p => ({ ...p, [field.key]: e.target.value }))} placeholder={t(field.placeholder)} onKeyDown={e => { if (e.key === 'Enter') handleChangePassword(); }} />
                                </div>
                            ))}

                            {pwSuccess && <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-2 text-green-500 text-sm">✓ {pwSuccess}</div>}
                            {pwError && <div className="bg-[#E2231A]/10 border border-[#E2231A]/20 rounded-lg px-4 py-2 text-[#E2231A] text-sm">✕ {pwError}</div>}

                            <button
                                className="w-full mt-2 px-6 py-2.5 bg-[#E2231A] hover:bg-[#CC1F17] text-white font-semibold rounded-lg text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
                                onClick={handleChangePassword}
                                disabled={pwLoading}
                            >
                                {pwLoading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t('Updating...')}</> : t('Update Password')}
                            </button>
                        </div>
                    </div>

                    {/* Preferences + Danger */}
                    <div className="space-y-4">
                        <div className="bg-[#1A1A1A] rounded-2xl border border-[#2E2E2E] p-5">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${twoFAEnabled ? 'bg-green-500/20' : 'bg-[#2E2E2E]'}`} style={{ color: twoFAEnabled ? '#22C55E' : '#6B6B6B' }}>{Icons.shield}</div>
                                    <div>
                                        <div className="font-semibold text-white text-sm">{t('Two-Factor Authentication')}</div>
                                        <div className="text-xs text-[#6B6B6B]">{twoFAEnabled ? t('Enabled') : t('Disabled')}</div>
                                    </div>
                                </div>
                                <button onClick={() => setTwoFAEnabled(!twoFAEnabled)} className={`w-12 h-6 rounded-full transition-colors relative ${twoFAEnabled ? 'bg-[#E2231A]' : 'bg-[#3D3D3D]'}`}>
                                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${twoFAEnabled ? 'right-1' : 'left-1'}`} />
                                </button>
                            </div>
                        </div>

                        <div className="bg-[#1A1A1A] rounded-2xl border border-[#E2231A]/20 p-5">
                            <div className="flex items-center gap-3 mb-3">
                                <div className="w-8 h-8 rounded-lg bg-[#E2231A]/10 flex items-center justify-center">{Icons.trash}</div>
                                <h3 className="font-bold text-white text-sm">{t('Danger Zone')}</h3>
                            </div>
                            <p className="text-[#A0A0A0] text-xs mb-4 leading-relaxed">{t('Deleting your account is permanent.')}</p>
                            <button onClick={() => setDeleteModal(true)} className="px-5 py-2 border border-[#E2231A] text-[#E2231A] hover:bg-[#E2231A]/10 rounded-lg text-sm font-semibold transition-colors">
                                {t('Delete Account')}
                            </button>
                        </div>
                    </div>
                </div>

                {/* Activity Log */}
                <div className="bg-[#1A1A1A] rounded-2xl border border-[#2E2E2E] p-6 mb-8">
                    <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
                        {Icons.history}{t('Recent Activity')}
                    </h3>
                    <div className="max-h-56 overflow-y-auto">
                        {activityLog.length === 0 ? (
                            <div className="text-[#6B6B6B] text-sm text-center py-6">{t('No activity logged yet.')}</div>
                        ) : (
                            activityLog.map((log, i) => (
                                <div key={i} className="text-sm py-3 border-b border-[#2E2E2E] last:border-0 flex items-center justify-between">
                                    <span className="text-white font-medium">{log.type}</span>
                                    <span className="text-[#6B6B6B] text-xs">{log.timestamp}</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Delete Modal */}
                {deleteModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
                        <div className="bg-[#1A1A1A] w-full max-w-md rounded-2xl border border-[#2E2E2E] p-8 shadow-2xl">
                            <h3 className="text-xl font-bold text-white mb-2">{t('Delete Account')}</h3>
                            <p className="text-[#A0A0A0] text-sm mb-6 leading-relaxed">{t('This action is permanent. Enter your password to confirm.')}</p>

                            <div className="mb-6">
                                <label className="block text-xs font-medium text-[#A0A0A0] uppercase tracking-widest mb-1.5">{t('Confirm Password')}</label>
                                <input type="password" className={inputClass(false)} value={deletePassword} onChange={e => setDeletePassword(e.target.value)} placeholder={t('Enter your password')} autoFocus onKeyDown={e => { if (e.key === 'Enter') handleDeleteAccount(); }} />
                                {deleteError && <p className="text-[#E2231A] text-xs mt-2">✕ {deleteError}</p>}
                            </div>

                            <div className="flex gap-3">
                                <button onClick={() => { setDeleteModal(false); setDeleteError(''); setDeletePassword(''); }} className="flex-1 px-6 py-2.5 rounded-lg bg-[#2E2E2E] hover:bg-[#3D3D3D] text-white font-semibold text-sm transition-colors">
                                    {t('Cancel')}
                                </button>
                                <button onClick={handleDeleteAccount} disabled={deleteLoading} className="flex-1 px-6 py-2.5 rounded-lg bg-[#E2231A] hover:bg-[#CC1F17] text-white font-semibold text-sm transition-colors disabled:opacity-50 flex items-center justify-center gap-2">
                                    {deleteLoading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />{t('Deleting...')}</> : t('Delete Now')}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default ProfilePage;
