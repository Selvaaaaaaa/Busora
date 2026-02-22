import React, { useState, useEffect, useRef } from 'react';
// Firebase storage imports removed as we use backend API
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

const getInitial = (name: string) => {
    if (!name) return 'U';
    return name.charAt(0).toUpperCase();
};

const ProfilePage: React.FC = () => {
    const { user } = useAuth();
    const navigate = useNavigate();
    const { t, i18n } = useTranslation();

    // FIX 1: Consolidated Profile State
    const [profileData, setProfileData] = useState({
        name: '',
        email: '',
        phone: '',
        role: '',
        photoURL: '',
        address: '',
        city: '',
        state: '',
        zip: '',
        dob: '',
        gender: '',
    });

    const [loading, setLoading] = useState(true);
    const [language, setLanguage] = useState(i18n.language || 'en');

    // FIX 2 & 3: Edit States
    const [isEditing, setIsEditing] = useState(false);
    const [editData, setEditData] = useState({
        name: '',
        phone: '',
        address: '',
        city: '',
        state: '',
        zip: '',
        dob: '',
        gender: '',
    });
    const [saving, setSaving] = useState(false);
    const [saveError, setSaveError] = useState('');
    const [saveSuccess, setSaveSuccess] = useState('');

    // FIX 4: Password States
    const [passwords, setPasswords] = useState({
        current: '',
        new: '',
        confirm: '',
    });
    const [pwLoading, setPwLoading] = useState(false);
    const [pwError, setPwError] = useState('');
    const [pwSuccess, setPwSuccess] = useState('');

    // FIX 5: Photo States
    const [photoUploading, setPhotoUploading] = useState(false);
    const [photoError, setPhotoError] = useState('');
    const fileInputRef = useRef<HTMLInputElement>(null);

    // FIX 6: Delete States
    const [deleteModal, setDeleteModal] = useState(false);
    const [deletePassword, setDeletePassword] = useState('');
    const [deleteLoading, setDeleteLoading] = useState(false);
    const [deleteError, setDeleteError] = useState('');

    const [twoFAEnabled, setTwoFAEnabled] = useState(false);
    const [notificationPrefs, setNotificationPrefs] = useState<any>({});
    const [activityLog, setActivityLog] = useState<any[]>([]);

    // FIX 5: Profile Picture Upload
    const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            setPhotoError('Please select an image file');
            toast.error('Please select an image file');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            setPhotoError('Image must be less than 2MB');
            toast.error('Image must be less than 2MB');
            return;
        }

        try {
            setPhotoUploading(true);
            setPhotoError('');

            const token = await auth.currentUser?.getIdToken() || localStorage.getItem('token');

            const formData = new FormData();
            formData.append('file', file);

            const res = await fetch(`${API}/api/users/profile/photo`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData,
            });

            if (!res.ok) throw new Error('Upload failed');

            const data = await res.json();
            const newPhotoURL = data.photoURL || data.url || data.photo_url;

            // Update Firebase profile
            if (auth.currentUser) {
                await updateProfile(auth.currentUser, {
                    photoURL: newPhotoURL,
                });
            }

            setProfileData(prev => ({
                ...prev,
                photoURL: newPhotoURL,
            }));
            toast.success('Photo updated successfully');

        } catch (err: any) {
            setPhotoError(err.message || 'Photo upload failed');
            toast.error(err.message || 'Photo upload failed');
        } finally {
            setPhotoUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    // FIX 1: Load User Data on Mount
    useEffect(() => {
        const loadProfile = async () => {
            try {
                setLoading(true);
                // Load from Firebase auth
                if (user) {
                    setProfileData(prev => ({
                        ...prev,
                        name: (user as any).displayName || (user as any).name || '',
                        email: user.email || '',
                        phone: (user as any).phone || (user as any).phoneNumber || '',
                        role: (user as any).role || 'user',
                        photoURL: (user as any).photoURL || '',
                    }));
                }

                // Also load from your backend API
                const token = await auth.currentUser?.getIdToken() || localStorage.getItem('token');

                const res = await fetch(`${API}/api/users/profile`, {
                    headers: {
                        'Authorization': `Bearer ${token}`,
                    }
                });

                if (res.ok) {
                    const data = await res.json();
                    setProfileData(prev => ({
                        ...prev,
                        ...data,
                    }));
                }
            } catch (err) {
                console.error('Failed to load profile:', err);
            } finally {
                setLoading(false);
            }
        };
        loadProfile();

        // Load activity log and settings using existing wrappers
        if (user) {
            userSettingsAPI.getActivityLog(user.id).then(setActivityLog).catch(() => setActivityLog([]));
            userSettingsAPI.loadSettings(user.id).then(settings => setNotificationPrefs(settings.notifications || {})).catch(() => setNotificationPrefs({}));
        }
    }, [user]);

    // FIX 2: Edit Profile Toggle
    const handleEditClick = () => {
        setEditData({
            name: profileData.name,
            phone: profileData.phone,
            address: profileData.address,
            city: profileData.city,
            state: profileData.state,
            zip: profileData.zip,
            dob: profileData.dob,
            gender: profileData.gender,
        });
        setIsEditing(true);
    };

    const handleCancelEdit = () => {
        setIsEditing(false);
        setEditData({ name: '', phone: '', address: '', city: '', state: '', zip: '', dob: '', gender: '' });
        setSaveError('');
    };

    // FIX 3: Save Profile Function
    const handleSaveProfile = async () => {
        if (!editData.name.trim()) {
            setSaveError('Name cannot be empty');
            return;
        }
        try {
            setSaving(true);
            setSaveError('');
            setSaveSuccess('');

            const token = await auth.currentUser?.getIdToken() || localStorage.getItem('token');

            // Update Firebase display name
            if (auth.currentUser) {
                await updateProfile(auth.currentUser, {
                    displayName: editData.name,
                });
            }

            // Update in backend API
            const res = await fetch(`${API}/api/users/profile`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    name: editData.name,
                    phone: editData.phone,
                    address: editData.address,
                    city: editData.city,
                    state: editData.state,
                    zip: editData.zip,
                    dob: editData.dob,
                    gender: editData.gender,
                }),
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.detail || err.message || 'Failed to update profile');
            }

            // Update local state
            setProfileData(prev => ({
                ...prev,
                ...editData
            }));

            setIsEditing(false);
            setSaveSuccess('Profile updated successfully');
            toast.success('Profile updated successfully');
            setTimeout(() => setSaveSuccess(''), 3000);

        } catch (err: any) {
            setSaveError(err.message || 'Update failed');
            toast.error(err.message || 'Update failed');
        } finally {
            setSaving(false);
        }
    };

    // FIX 4: Change Password Function
    const handleChangePassword = async () => {
        if (!passwords.current) {
            setPwError('Enter your current password');
            return;
        }
        if (passwords.new.length < 6) {
            setPwError('New password must be at least 6 characters');
            return;
        }
        if (passwords.new !== passwords.confirm) {
            setPwError('New passwords do not match');
            return;
        }

        try {
            setPwLoading(true);
            setPwError('');
            setPwSuccess('');

            const credential = EmailAuthProvider.credential(user?.email || '', passwords.current);
            await reauthenticateWithCredential(auth.currentUser!, credential);

            await updatePassword(auth.currentUser!, passwords.new);

            setPwSuccess('Password changed successfully');
            toast.success('Password changed successfully');
            setPasswords({ current: '', new: '', confirm: '' });
            setTimeout(() => setPwSuccess(''), 3000);

        } catch (err: any) {
            if (err.code === 'auth/wrong-password') {
                setPwError('Current password is incorrect');
            } else if (err.code === 'auth/weak-password') {
                setPwError('New password is too weak');
            } else {
                setPwError(err.message || 'Password change failed');
            }
            toast.error(err.message || 'Password change failed');
        } finally {
            setPwLoading(false);
        }
    };

    // FIX 6: Delete Account Function
    const handleDeleteAccount = async () => {
        if (!deletePassword) {
            setDeleteError('Enter your password to confirm deletion');
            return;
        }
        try {
            setDeleteLoading(true);
            setDeleteError('');

            const credential = EmailAuthProvider.credential(user?.email || '', deletePassword);
            await reauthenticateWithCredential(auth.currentUser!, credential);

            const token = await auth.currentUser?.getIdToken() || localStorage.getItem('token');

            // Delete from backend
            await fetch(`${API}/api/users/profile`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });

            // Delete from Firebase
            await deleteUser(auth.currentUser!);

            toast.success('Account deleted successfully');
            navigate('/');

        } catch (err: any) {
            if (err.code === 'auth/wrong-password') {
                setDeleteError('Password is incorrect');
            } else {
                setDeleteError(err.message || 'Delete failed');
            }
            toast.error(err.message || 'Delete failed');
        } finally {
            setDeleteLoading(false);
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-dark flex flex-col items-center justify-center gap-4">
                <div className="w-12 h-12 border-4 border-[#E2231A] border-t-transparent rounded-full animate-spin"></div>
                <p className="text-gray-400 font-medium animate-pulse">{t('Loading your profile...')}</p>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-dark">
            <div className="max-w-5xl mx-auto mt-8 px-1 md:px-0">
                <div className="flex flex-col md:flex-row gap-4">
                    {/* Sidebar Card */}
                    <div className="w-full md:w-1/3 flex flex-col items-center bg-dark-card rounded-2xl border border-dark-border py-6 px-3 mb-4 md:mb-0">
                        <div className="relative group mb-2">
<<<<<<< HEAD
                            {profileData.photoURL ? (
                                <img
                                    src={profileData.photoURL}
                                    alt="Profile"
                                    className="w-36 h-36 rounded-full object-cover border-4 border-redbus shadow-2xl transition-transform group-hover:scale-105 bg-dark-secondary ring-4 ring-dark"
                                    style={{ boxShadow: '0 6px 32px 0 rgba(80,80,180,0.12)' }}
                                />
                            ) : (
                                <div className="w-36 h-36 rounded-full bg-redbus flex items-center justify-center border-4 border-redbus shadow-2xl transition-transform group-hover:scale-105 ring-4 ring-dark">
                                    <span className="text-white font-bold text-5xl select-none">
                                        {getInitial(profileData.name || profileData.email)}
                                    </span>
                                </div>
                            )}

                            <button
                                type="button"
=======
                            <img
                                src={photoUrl || '/avatar-default.png'}
                                alt="Profile"
                                className="w-36 h-36 rounded-full object-cover border-4 border-[#E2231A] shadow-2xl transition-transform group-hover:scale-105 bg-dark-secondary ring-4 ring-dark"
                                style={{ boxShadow: '0 6px 32px 0 rgba(80,80,180,0.12)' }}
                            />
                            <button
                                className="absolute bottom-2 right-2 bg-gradient-to-br from-[#E2231A] to-[#CC1F17] text-white rounded-full p-2 shadow-md cursor-pointer hover:scale-110 transition"
                                title={t('Upload Photo')}
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                                onClick={() => fileInputRef.current?.click()}
                                disabled={photoUploading}
                                className="absolute bottom-2 right-2 bg-gradient-to-br from-redbus to-[#CC1F17] text-white rounded-full p-2 shadow-md cursor-pointer hover:scale-110 transition disabled:opacity-50 disabled:cursor-not-allowed"
                                title={t('Upload Photo')}
                            >
                                <span className="material-symbols-rounded text-lg">
                                    {photoUploading ? 'sync' : 'upload'}
                                </span>
                            </button>

                            <input
                                type="file"
                                accept="image/*"
                                ref={fileInputRef}
                                style={{ display: 'none' }}
                                onChange={handlePhotoUpload}
                            />
<<<<<<< HEAD

                            {photoError && (
                                <div className="bg-[#E2231A]/10 border border-[#E2231A]/20 rounded-lg px-2 py-1 mt-2 text-[#E2231A] text-[10px] text-center">
                                    ✕ {photoError}
=======
                            {uploading && (
                                <div className="absolute left-1/2 -translate-x-1/2 bottom-[-2.5rem] w-44 flex flex-col items-center z-10">
                                    <div className="w-full h-2 bg-dark-secondary rounded-full overflow-hidden mb-1">
                                        <div
                                            className="h-2 bg-gradient-to-r from-[#E2231A] to-[#CC1F17] rounded-full transition-all duration-200"
                                            style={{ width: `${uploadProgress}%` }}
                                        ></div>
                                    </div>
                                    <div className="text-xs text-white">
                                        {t('Uploading...')} {uploadProgress.toFixed(0)}% {uploadTimeLeft && `| ${t('Time left')}: ${uploadTimeLeft}`}
                                    </div>
                                </div>
                            )}
                            {showImageUrl && photoUrl && (
                                <div className="absolute left-1/2 -translate-x-1/2 bottom-[-4.5rem] w-64 flex flex-col items-center z-20 bg-dark border border-dark-border rounded-xl shadow-lg p-2">
                                    <div className="text-xs text-[#E2231A] mb-1">{t('Image uploaded!')}</div>
                                    <img src={photoUrl} alt="Uploaded preview" className="w-16 h-16 rounded-full object-cover border-2 border-[#E2231A] mb-1" />
                                    <div className="flex items-center gap-2">
                                        <input
                                            className="text-xs bg-dark-card rounded px-1 py-0.5 border border-dark-border w-36 overflow-x-auto"
                                            value={photoUrl}
                                            readOnly
                                            style={{ fontSize: '10px' }}
                                        />
                                        <button
                                            className="text-xs px-2 py-1 bg-[#E2231A] text-white rounded hover:bg-[#CC1F17]"
                                            onClick={() => {
                                                navigator.clipboard.writeText(photoUrl);
                                                setCopied(true);
                                                setTimeout(() => setCopied(false), 1500);
                                            }}
                                        >{copied ? t('Copied!') : t('Copy Link')}</button>
                                    </div>
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                                </div>
                            )}
                        </div>
                        {/* Remove manual URL input and update button, now handled by upload */}
                        <div className="mt-3 text-center">
<<<<<<< HEAD
                            <div className="text-2xl font-bold text-white">{profileData.name}</div>
                            <div className="flex items-center justify-center gap-1 text-[#A0A0A0] text-sm mt-1">
                                <span className="material-symbols-rounded text-base">mail</span>
                                {profileData.email}
                            </div>
                            <div className="mt-2 text-redbus font-medium flex items-center justify-center gap-1">
                                <span className="material-symbols-rounded text-base">call</span>
                                {profileData.phone || <span className="text-[#6B6B6B]">{t('No phone')}</span>}
=======
                            <div className="text-2xl font-bold text-white">{firstName} {lastName}</div>
                            <div className="material-symbols-rounded text-base align-middle">{email}</div>
                            <div className="mt-2 text-[#E2231A] font-medium flex items-center justify-center gap-1">
                                <span className="material-symbols-rounded text-base align-middle">Mo. </span>
                                {phone || <span className="text-[#6B6B6B]">{t('No phone')}</span>}
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                            </div>
                        </div>
                    </div>
                    {/* Main Content Card */}
                    <div className="w-full md:w-2/3 flex flex-col gap-4">
                        <div className="flex justify-between items-center mb-2">
                            <h2 className="text-xl font-bold text-white tracking-tight">{t('Personal Details')}</h2>
                            {!isEditing ? (
                                <button
                                    onClick={handleEditClick}
                                    className="text-sm font-medium text-redbus hover:underline"
                                >
                                    {t('Edit Profile')}
                                </button>
                            ) : (
                                <button
                                    onClick={handleCancelEdit}
                                    className="text-sm font-medium text-[#6B6B6B] hover:text-white"
                                >
                                    {t('Cancel')}
                                </button>
                            )}
                        </div>

                        <div className="flex gap-3">
                            <div className="flex-1">
<<<<<<< HEAD
                                <label className="block font-medium mb-1 text-white">{t('Full Name')}</label>
=======
                                <label className="block font-medium mb-1 text-white">{t('First Name')}</label>
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                                <input
                                    className={`input-modern w-full ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.name : profileData.name}
                                    onChange={e => setEditData(prev => ({ ...prev, name: e.target.value }))}
                                    placeholder={t('Enter your full name')}
                                    disabled={!isEditing}
                                />
                            </div>
                            <div className="flex-1">
<<<<<<< HEAD
=======
                                <label className="block font-medium mb-1 text-white">{t('Last Name')}</label>
                                <input
                                    className="input-modern w-full"
                                    value={lastName}
                                    onChange={e => setLastName(e.target.value)}
                                    placeholder={t('Enter your last name')}
                                />
                            </div>
                            <div className="flex-1">
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                                <label className="block font-medium mb-1 text-white">{t('Email')}</label>
                                <input
                                    className="input-modern w-full opacity-70 cursor-not-allowed"
                                    value={profileData.email}
                                    placeholder={t('Enter your email')}
                                    disabled
                                />
                            </div>
                        </div>

                        <div className="flex gap-3">
                            <div className="flex-1">
                                <label className="block font-medium mb-1 text-white">{t('Phone')}</label>
                                <input
                                    className={`input-modern w-full bg-dark/80 border border-dark-border rounded-xl ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.phone : profileData.phone}
                                    onChange={e => setEditData(prev => ({ ...prev, phone: e.target.value }))}
                                    placeholder={t('Enter your phone')}
                                    disabled={!isEditing}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Address')}</label>
                                <input
                                    className={`input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.address : profileData.address}
                                    onChange={e => setEditData(prev => ({ ...prev, address: e.target.value }))}
                                    placeholder={t('Address')}
                                    disabled={!isEditing}
                                />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('City')}</label>
                                <input
                                    className={`input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.city : profileData.city}
                                    onChange={e => setEditData(prev => ({ ...prev, city: e.target.value }))}
                                    placeholder={t('City')}
                                    disabled={!isEditing}
                                />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('State')}</label>
                                <input
                                    className={`input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.state : profileData.state}
                                    onChange={e => setEditData(prev => ({ ...prev, state: e.target.value }))}
                                    placeholder={t('State')}
                                    disabled={!isEditing}
                                />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('ZIP')}</label>
                                <input
                                    className={`input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.zip : profileData.zip}
                                    onChange={e => setEditData(prev => ({ ...prev, zip: e.target.value }))}
                                    placeholder={t('ZIP')}
                                    disabled={!isEditing}
                                />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Date of Birth')}</label>
                                <input
                                    className={`input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.dob : profileData.dob}
                                    onChange={e => setEditData(prev => ({ ...prev, dob: e.target.value }))}
                                    placeholder={t('Date of Birth')}
                                    disabled={!isEditing}
                                />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Gender')}</label>
                                <input
                                    className={`input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl ${!isEditing ? 'opacity-70 cursor-not-allowed' : ''}`}
                                    value={isEditing ? editData.gender : profileData.gender}
                                    onChange={e => setEditData(prev => ({ ...prev, gender: e.target.value }))}
                                    placeholder={t('Gender')}
                                    disabled={!isEditing}
                                />
                            </div>
                        </div>

                        <div className="flex flex-col gap-3">
                            {saveSuccess && (
                                <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-3 text-green-500 text-sm">
                                    ✓ {saveSuccess}
                                </div>
                            )}

                            {saveError && (
                                <div className="bg-[#E2231A]/10 border border-[#E2231A]/20 rounded-lg px-4 py-3 text-[#E2231A] text-sm">
                                    ✕ {saveError}
                                </div>
                            )}

                            {isEditing && (
                                <button
<<<<<<< HEAD
                                    className="mt-6 px-12 py-3 bg-redbus text-white rounded-2xl hover:bg-[#CC1F17] transition font-bold text-lg w-fit self-end flex items-center gap-3 tracking-tight disabled:opacity-50"
                                    onClick={handleSaveProfile}
                                    disabled={saving}
=======
                                    className="px-6 py-2 bg-[#E2231A] text-white rounded-full hover:bg-[#CC1F17] transition font-semibold text-base"
                                    // eslint-disable-next-line react-hooks/exhaustive-deps
                                    onClick={useCallback(debounce(async () => {
                                        if (!user) return;
                                        try {
                                            await userSettingsAPI.updatePhone(user.id, phone);
                                            toast.success('Phone updated!');
                                        } catch {
                                            toast.error('Failed to update phone');
                                        }
                                    }, 500, { leading: true, trailing: false }), [user, phone])}
                                    disabled={loading}
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                                >
                                    <span className="material-symbols-rounded text-xl">
                                        {saving ? 'sync' : 'save'}
                                    </span>
                                    {saving ? t('Saving...') : t('Save Profile')}
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                <hr className="my-12 border-dark-border" />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-12">
                    {/* Security Section */}
                    <div className="bg-dark-card rounded-2xl border border-dark-border p-6 shadow-sm">
                        <div className="flex items-center gap-3 mb-6">
                            <span className="material-symbols-rounded text-[#E2231A] text-2xl">security</span>
                            <h2 className="text-xl font-bold text-white tracking-tight">{t('Security Settings')}</h2>
                        </div>

                        <div className="space-y-4">
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Current Password')}</label>
                                <input
                                    type="password"
                                    className="input-modern w-full"
                                    value={passwords.current}
                                    onChange={e => setPasswords(prev => ({ ...prev, current: e.target.value }))}
                                    placeholder={t('Enter current password')}
                                />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('New Password')}</label>
                                <input
                                    type="password"
                                    className="input-modern w-full"
                                    value={passwords.new}
                                    onChange={e => setPasswords(prev => ({ ...prev, new: e.target.value }))}
                                    placeholder={t('Min 6 characters')}
                                />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Confirm New Password')}</label>
                                <input
                                    type="password"
                                    className="input-modern w-full"
                                    value={passwords.confirm}
                                    onChange={e => setPasswords(prev => ({ ...prev, confirm: e.target.value }))}
                                    placeholder={t('Confirm new password')}
                                />
                            </div>

                            {pwSuccess && (
                                <div className="bg-green-500/10 border border-green-500/20 rounded-lg px-4 py-2 text-green-500 text-sm">
                                    ✓ {pwSuccess}
                                </div>
                            )}

                            {pwError && (
                                <div className="bg-[#E2231A]/10 border border-[#E2231A]/20 rounded-lg px-4 py-2 text-[#E2231A] text-sm">
                                    ✕ {pwError}
                                </div>
                            )}

                            <button
                                className="w-full mt-2 px-6 py-2 bg-redbus text-white rounded-full hover:bg-[#CC1F17] transition font-semibold disabled:opacity-50"
                                onClick={handleChangePassword}
                                disabled={pwLoading}
                            >
                                {pwLoading ? t('Updating...') : t('Update Password')}
                            </button>
                        </div>
                    </div>

                    {/* Preferences & Danger Zone */}
                    <div className="space-y-6">
                        <div className="bg-dark-card rounded-2xl border border-dark-border p-6 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-3">
                                    <span className={`material-symbols-rounded text-2xl ${twoFAEnabled ? 'text-green-500' : 'text-[#6B6B6B]'}`}>
                                        {twoFAEnabled ? 'verified_user' : 'gpp_bad'}
                                    </span>
                                    <div>
                                        <div className="font-bold text-white">{t('Two-Factor Authentication')}</div>
                                        <div className="text-sm text-[#A0A0A0]">{twoFAEnabled ? t('Enabled') : t('Disabled')}</div>
                                    </div>
                                </div>
                                <button
                                    onClick={() => setTwoFAEnabled(!twoFAEnabled)}
                                    className={`w-12 h-6 rounded-full transition-colors relative ${twoFAEnabled ? 'bg-[#E2231A]' : 'bg-[#3D3D3D]'}`}
                                >
                                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${twoFAEnabled ? 'right-1' : 'left-1'}`} />
                                </button>
                            </div>
                        </div>
<<<<<<< HEAD

                        <div className="bg-dark-card rounded-2xl border border-dark-border p-6 shadow-sm border-red-500/20">
                            <div className="flex items-center gap-3 mb-4 text-[#E2231A]">
                                <span className="material-symbols-rounded">delete_forever</span>
                                <h3 className="font-bold text-white">{t('Danger Zone')}</h3>
                            </div>
                            <p className="text-[#A0A0A0] text-sm mb-4">
                                {t('Deleting your account is permanent. All your data will be cleared from our servers.')}
                            </p>
                            <button
                                onClick={() => setDeleteModal(true)}
                                className="px-6 py-2 border border-[#E2231A] text-[#E2231A] rounded-full hover:bg-[#E2231A]/10 transition font-semibold"
=======
                        {/* Address/Details */}
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Address')}</label>
                                <input className="input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl" value={address} onChange={e => setAddress(e.target.value)} placeholder={t('Address')} />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('City')}</label>
                                <input className="input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl" value={city} onChange={e => setCity(e.target.value)} placeholder={t('City')} />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('State')}</label>
                                <input className="input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl" value={stateVal} onChange={e => setStateVal(e.target.value)} placeholder={t('State')} />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('ZIP')}</label>
                                <input className="input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl" value={zip} onChange={e => setZip(e.target.value)} placeholder={t('ZIP')} />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Date of Birth')}</label>
                                <input className="input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl" value={dob} onChange={e => setDob(e.target.value)} placeholder={t('Date of Birth')} />
                            </div>
                            <div>
                                <label className="block font-medium mb-1 text-white">{t('Gender')}</label>
                                <input className="input-modern w-full mb-2 bg-dark/80 border border-dark-border rounded-xl" value={gender} onChange={e => setGender(e.target.value)} placeholder={t('Gender')} />
                            </div>
                        </div>
                        <button
                            className="mt-2 px-6 py-2 bg-[#E2231A] text-white rounded-full hover:bg-[#CC1F17] transition font-semibold w-fit self-end tracking-wide text-base"
                            // eslint-disable-next-line react-hooks/exhaustive-deps
                            onClick={useCallback(debounce(async () => {
                                if (!user) return;
                                try {
                                    await userSettingsAPI.updateDetails(user.id, { address, city, state: stateVal, zip, dob, gender });
                                    toast.success('Details updated!');
                                } catch {
                                    toast.error('Failed to update details');
                                }
                            }, 500, { leading: true, trailing: false }), [user, address, city, stateVal, zip, dob, gender])}
                            disabled={loading}
                        >
                            <span className="material-symbols-rounded align-middle mr-1 text-base">
                                {t('Update Details')}</span>
                        </button>
                        <div>
                            <label className="block font-medium mb-1 text-white">{t('Language')}</label>
                            <select
                                className="input-modern w-full bg-dark/80 border border-dark-border rounded-xl"
                                value={language}
                                onChange={e => setLanguage(e.target.value)}
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                            >
                                {t('Delete Account')}
                            </button>
                        </div>
<<<<<<< HEAD
=======
                        <button
                            className="mt-6 px-12 py-3 bg-[#E2231A] text-white rounded-2xl hover:bg-[#CC1F17] transition font-bold text-lg w-fit self-end flex items-center gap-3 tracking-tight"
                            onClick={handleProfileSave}
                            disabled={loading}
                        >
                            <span className="material-symbols-rounded text-xl">
                                {t('Save Profile')}</span>
                        </button>
                    </div>
                </div>
                <hr className="my-12 border-dark-border" />
                {/* Notification Preferences */}
                <div className="bg-dark-card/70 rounded-2xl px-8 py-8 border border-dark-border mb-12">
                    <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 text-[#E2231A]">
                        <span className="material-symbols-rounded text-2xl">
                            {t('Notification Preferences')}</span>
                    </h3>
                    <div className="flex flex-col gap-4">
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={!!notificationPrefs.email} onChange={e => {
                                setNotificationPrefs((p: any) => ({ ...p, email: e.target.checked }));
                            }} className="accent-[#E2231A] w-5 h-5" />
                            <span>{t('Email Notifications')}</span>
                        </label>
                        <label className="flex items-center gap-2 cursor-pointer">
                            <input type="checkbox" checked={!!notificationPrefs.sms} onChange={e => {
                                setNotificationPrefs((p: any) => ({ ...p, sms: e.target.checked }));
                            }} className="accent-[#E2231A] w-5 h-5" />
                            <span>{t('SMS Notifications')}</span>
                        </label>
                        <button
                            className="mt-3 px-7 py-2 bg-[#E2231A] text-white rounded-full hover:bg-[#CC1F17] transition font-semibold w-fit tracking-wide text-base"
                            // eslint-disable-next-line react-hooks/exhaustive-deps
                            onClick={useCallback(debounce(async () => {
                                if (!user) return;
                                try {
                                    await userSettingsAPI.updateNotificationPreferences(user.id, notificationPrefs);
                                    toast.success('Notification preferences updated!');
                                } catch {
                                    toast.error('Failed to update notification preferences');
                                }
                            }, 500, { leading: true, trailing: false }), [user, notificationPrefs])}
                            disabled={loading}
                        >
                            <span className="material-symbols-rounded align-middle mr-1 text-base">
                                {t('Save Preferences')}</span>
                        </button>
                    </div>
                </div>
                <div className="bg-dark-card/70 rounded-2xl px-8 py-8 border border-dark-border mb-12">
                    <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 text-purple-400">
                        <span className="material-symbols-rounded text-2xl">
                            {t('Two-Factor Authentication')}</span>
                    </h3>
                    <div className="flex items-center gap-6">
                        <span className={twoFAEnabled ? 'text-emerald-400 font-semibold flex items-center gap-1' : 'text-[#6B6B6B] flex items-center gap-1'}>
                            <span className="material-symbols-rounded text-lg">{twoFAEnabled ? 'verified_user' : 'lock'}</span>
                            {twoFAEnabled ? t('Enabled') : t('Disabled')}
                        </span>
                        <button
                            className={`px-8 py-2.5 rounded-full transition text-white font-semibold shadow-2xl ${twoFAEnabled ? 'bg-red-600 hover:bg-red-700' : 'bg-green-600 hover:bg-green-700'} ${twoFALoading ? 'opacity-60 cursor-not-allowed' : ''}`}
                            onClick={handleToggle2FA}
                            disabled={twoFALoading}
                        >
                            <span className="material-symbols-rounded align-middle mr-1 text-base">
                                {twoFAEnabled ? t('Disable 2FA') : t('Enable 2FA')}</span>
                        </button>
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                    </div>
                </div>

                {/* Activity Log */}
                <div className="bg-dark-card/70 rounded-2xl px-8 py-8 border border-dark-border mb-12 shadow-sm">
                    <h3 className="text-xl font-semibold mb-6 flex items-center gap-2 text-pink-400">
                        <span className="material-symbols-rounded text-2xl tracking-tighter">history</span>
                        {t('Recent Activity')}
                    </h3>
<<<<<<< HEAD
                    <div className="bg-dark-secondary/50 rounded-xl p-5 max-h-56 overflow-y-auto border border-dark-border custom-scrollbar">
                        {activityLog.length === 0 ? (
                            <div className="text-[#6B6B6B] text-center py-4">{t('No activity logged yet.')}</div>
                        ) : (
                            activityLog.map((log, i) => (
                                <div key={i} className="text-sm py-2 border-b border-dark-border last:border-0 flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <span className="material-symbols-rounded text-base text-[#E2231A]">event</span>
                                        <span className="font-medium text-white">{log.type}</span>
=======
                    <div className="bg-dark-secondary/50 rounded-xl p-5 max-h-40 overflow-y-auto border border-dark-border">
                        {activityLog.length === 0 && <div className="text-[#6B6B6B]">No activity yet.</div>}
                        {activityLog.map((log, i) => (
                            <div key={i} className="text-sm mb-1 flex items-center gap-2">
                                <span className="material-symbols-rounded text-base text-[#E2231A]">event</span>
                                <span className="font-medium">{log.type}</span>
                                <span className="text-[#6B6B6B]">— {log.timestamp}</span>
                            </div>
                        ))}
                    </div>
                </div>
                <div className="bg-dark-card/70 rounded-2xl px-8 py-8 border border-dark-border mb-12">
                    <h3 className="text-xl font-semibold mb-4 flex items-center gap-2 text-emerald-400">
                        <span className="material-symbols-rounded text-2xl">
                            {t('Reset Password')} </span>
                    </h3>
                    <form className="flex flex-col gap-5" onSubmit={e => { e.preventDefault(); handlePasswordReset(); }} autoComplete="off">
                        <input
                            className="input-modern bg-dark/80 border border-dark-border rounded-xl"
                            type="password"
                            value={currentPassword}
                            onChange={e => setCurrentPassword(e.target.value)}
                            placeholder={t('Current Password')}
                            autoComplete="current-password"
                        />
                        <input
                            className="input-modern bg-dark/80 border border-dark-border rounded-xl"
                            type="password"
                            value={newPassword}
                            onChange={e => setNewPassword(e.target.value)}
                            placeholder={t('New Password')}
                            autoComplete="new-password"
                        />
                        <button
                            type="submit"
                            className="mt-4 px-12 py-3 bg-emerald-600 text-white rounded-2xl hover:bg-emerald-700 transition font-bold text-lg w-fit self-end flex items-center gap-3 tracking-tight"
                            disabled={loading}
                        >
                            <span className="material-symbols-rounded text-xl">
                                {t('Update Password')}</span>
                        </button>
                    </form>
                    {/* Delete Account button and modal moved here */}
                    <div className="mt-8 bg-dark-card/70 rounded-2xl px-5 py-6 border border-red-800/40">
                        <button
                            className="px-10 py-3 bg-gradient-to-r from-red-600 to-pink-600 text-white rounded-2xl shadow-2xl hover:from-red-700 hover:to-pink-700 transition font-bold text-lg flex items-center gap-3 tracking-tight"
                            onClick={() => setDeleteModal(true)}
                        >
                            <span className="material-symbols-rounded text-xl">
                                {t('Delete My Account')}</span>
                        </button>
                        {deleteModal && (
                            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 animate-fade-in">
                                <div className="bg-dark px-10 py-12 rounded-2xl w-full max-w-md border border-red-800/50 relative flex flex-col gap-6">
                                    <span className="absolute -top-8 left-1/2 -translate-x-1/2 bg-red-600 text-white rounded-full p-3 shadow-lg animate-bounce">
                                    </span>
                                    <h4 className="text-xl font-bold mb-2 text-red-600 text-center tracking-tight">{t('Confirm Account Deletion')}</h4>
                                    {/* Masked email display */}
                                    <p className="mb-1 text-white text-center text-sm">
                                        {(() => {
                                            if (!email) return null;
                                            const [name, domain] = email.split('@');
                                            if (!name || !domain) return null;
                                            let masked = name;
                                            if (name.length > 4) {
                                                masked = name.slice(0, 2) + '*'.repeat(name.length - 4) + name.slice(-2);
                                            } else if (name.length > 2) {
                                                masked = name[0] + '*'.repeat(name.length - 2) + name.slice(-1);
                                            } else {
                                                masked = name[0] + '*';
                                            }
                                            return `OTP will be sent to: ${masked}@${domain}`;
                                        })()}
                                    </p>
                                    <button
                                        className="mb-3 px-5 py-2 bg-[#E2231A] text-white rounded-full hover:bg-[#CC1F17] transition font-semibold text-base"
                                        onClick={async () => {
                                            try {
                                                if (!user) return;
                                                await userSettingsAPI.sendDeleteAccountOtp(user.id);
                                                toast.success(t('OTP sent to your email.'));
                                            } catch {
                                                toast.error(t('Failed to send OTP.'));
                                            }
                                        }}
                                    >
                                        {t('Send OTP')}
                                    </button>
                                    <p className="mb-4 text-white text-center">Enter OTPs sent to your email and 2FA app to confirm account deletion.</p>
                                    <input
                                        className="input-modern mb-2 w-full text-center focus:ring-2 focus:ring-red-400/60 bg-dark border border-dark-border rounded-xl text-white"
                                        value={emailOtp}
                                        onChange={e => setEmailOtp(e.target.value)}
                                        placeholder={t('Email OTP')}
                                    />
                                    {twoFAEnabled && (
                                        <input
                                            className="input-modern mb-2 w-full text-center focus:ring-2 focus:ring-red-400/60 bg-dark border border-dark-border rounded-xl text-white"
                                            value={twofaOtp}
                                            onChange={e => setTwofaOtp(e.target.value)}
                                            placeholder={t('2FA OTP')}
                                        />
                                    )}
                                    <div className="flex gap-4 mt-4 justify-center">
                                        <button
                                            className="px-5 py-2 bg-dark-secondary text-white rounded hover:bg-dark-secondary transition"
                                            onClick={() => setDeleteModal(false)}
                                            disabled={deleteLoading}
                                        >{t('Cancel')}</button>
                                        <button
                                            className="px-5 py-2 bg-gradient-to-r from-red-600 to-pink-600 text-white rounded shadow-lg hover:from-red-700 hover:to-pink-700 transition font-semibold tracking-wide"
                                            disabled={deleteLoading}
                                            onClick={async () => {
                                                setDeleteLoading(true);
                                                try {
                                                    if (!user) return;
                                                    await userSettingsAPI.deleteAccount(user.id, emailOtp, twofaOtp);
                                                    toast.success('Account deleted.');
                                                    setTimeout(() => window.location.href = '/login', 1500);
                                                } catch (e: any) {
                                                    toast.error(e?.response?.data?.detail || 'Failed to delete account');
                                                }
                                                setDeleteLoading(false);
                                            }}
                                        >
                                            <span className="material-symbols-rounded align-middle mr-1 text-base">delete_forever</span>
                                            {t('Confirm Delete')}
                                        </button>
>>>>>>> 0498273fb9cb693db4ecfad7ef3f370e178a1b19
                                    </div>
                                    <span className="text-[#6B6B6B] text-xs">{log.timestamp}</span>
                                </div>
                            ))
                        )}
                    </div>
                </div>

                {/* Delete Account Modal */}
                {deleteModal && (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-dark/95 backdrop-blur-md">
                        <div className="bg-dark-card w-full max-w-md rounded-3xl border border-dark-border p-8 shadow-2xl animate-in fade-in zoom-in duration-300">
                            <h3 className="text-2xl font-bold text-white mb-2">{t('Delete Account')}</h3>
                            <p className="text-[#A0A0A0] mb-6 leading-relaxed">
                                {t('This action is permanent and cannot be undone. Please enter your password to confirm deletion.')}
                            </p>

                            <div className="mb-8">
                                <label className="block font-bold mb-2 text-white text-sm">{t('CONFIRM PASSWORD')}</label>
                                <input
                                    type="password"
                                    className="input-modern w-full bg-dark/50"
                                    value={deletePassword}
                                    onChange={e => setDeletePassword(e.target.value)}
                                    placeholder={t('Enter your password')}
                                    autoFocus
                                />
                                {deleteError && (
                                    <p className="text-[#E2231A] text-xs mt-2 flex items-center gap-1 font-medium italic">
                                        ✕ {deleteError}
                                    </p>
                                )}
                            </div>

                            <div className="flex gap-4">
                                <button
                                    onClick={() => {
                                        setDeleteModal(false);
                                        setDeleteError('');
                                        setDeletePassword('');
                                    }}
                                    className="flex-1 px-6 py-3 rounded-2xl bg-dark border border-dark-border text-white font-bold hover:bg-dark-secondary transition-all"
                                >
                                    {t('Back')}
                                </button>
                                <button
                                    onClick={handleDeleteAccount}
                                    disabled={deleteLoading}
                                    className="flex-1 px-6 py-3 rounded-2xl bg-redbus text-white font-bold hover:bg-[#CC1F17] transition-all disabled:opacity-50 shadow-lg shadow-[#E2231A]/20"
                                >
                                    {deleteLoading ? t('Deleting...') : t('Delete Now')}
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
