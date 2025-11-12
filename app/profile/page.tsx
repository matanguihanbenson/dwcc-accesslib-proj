'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useDebounce } from '@/lib/hooks/useDebounce'
import { notify } from '@/lib/notification'

interface User {
  id: string
  account_id: string
  name: string
  email: string
  contact_number?: string
  role: string
  avatar?: string
}

function Profile() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [showUpdateModal, setShowUpdateModal] = useState(false)
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [updateForm, setUpdateForm] = useState({
    full_name: '',
    email: '',
    contact_number: '',
    username: ''
  })
  const [passwordForm, setPasswordForm] = useState({
    old_password: '',
    new_password: '',
    confirm_password: ''
  })
  const [validationErrors, setValidationErrors] = useState({
    full_name: '',
    email: '',
    contact_number: '',
    username: '',
    old_password: '',
    new_password: '',
    confirm_password: ''
  })
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // Debounced username for checking availability
  const debouncedUsername = useDebounce(updateForm.username, 500)

  // Check username availability function
  const checkUsernameAvailability = useCallback(async (username: string) => {
    const trimmedUsername = username.trim()
    
    // Clear any existing error first
    setValidationErrors((prev) => ({
      ...prev,
      username: '',
    }))

    // If it's the same as current username or too short, don't check
    if (trimmedUsername === user?.id || trimmedUsername.length < 3) {
      return
    }
    
    try {
      const response = await fetch('/api/users/check-username', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({ username: trimmedUsername })
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        if (!data.data.available) {
          setValidationErrors(prev => ({
            ...prev,
            username: data.data.message
          }))
        }
      } else {
        setValidationErrors(prev => ({
          ...prev,
          username: 'Error checking username availability'
        }))
      }
    } catch (error) {
      setValidationErrors(prev => ({
        ...prev,
        username: 'Error checking username availability'
      }))
    }
  }, [user?.id])

  // Check username availability when debounced value changes
  useEffect(() => {
    if (debouncedUsername && debouncedUsername !== user?.id) {
      checkUsernameAvailability(debouncedUsername)
    }
  }, [debouncedUsername, checkUsernameAvailability, user?.id])

  // Fetch user profile data
  useEffect(() => {
    const fetchProfile = async () => {
      try {
        // Add cache busting to ensure fresh data after login/session change
        const response = await fetch('/api/users/profile', {
          credentials: 'include',
          cache: 'no-store', // Prevent caching of profile data
          headers: {
            'Cache-Control': 'no-cache, no-store, must-revalidate',
            'Pragma': 'no-cache'
          }
        })
        
        if (response.ok) {
          const data = await response.json()
          if (data.success) {
            setUser(data.data)
          } else {
            console.error('Profile fetch failed:', data.message)
            router.push('/login')
          }
        } else {
          console.error('Profile fetch failed with status:', response.status)
          router.push('/login')
        }
      } catch (error) {
        console.error('Error fetching profile:', error)
        router.push('/login')
      } finally {
        setLoading(false)
      }
    }

    if (status !== 'loading') {
      fetchProfile()
    }
  }, [status, router])

  if (loading || status === 'loading') {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <div className="text-gray-600">Loading profile...</div>
        </div>
      </div>
    )
  }

  if (!user) {
    return null
  }

  const openUpdateModal = () => {
    setUpdateForm({
      full_name: user.name || '',
      email: user.email || '',
      contact_number: user.contact_number || '',
      username: user.id || '',
    });
    // Clear all validation errors when opening the modal
    setValidationErrors({
      full_name: '',
      email: '',
      contact_number: '',
      username: '',
      old_password: '',
      new_password: '',
      confirm_password: '',
    });
    setShowUpdateModal(true)
  }

  const openPasswordModal = () => {
    setPasswordForm({
      old_password: '',
      new_password: '',
      confirm_password: ''
    })
    setValidationErrors({ full_name: '', email: '', contact_number: '', username: '', old_password: '', new_password: '', confirm_password: '' })
    setShowPasswordModal(true)
  }


  const validateForm = () => {
    const errors: any = {}
    
    if (!updateForm.full_name.trim()) {
      errors.full_name = 'Full name is required'
    } else if (updateForm.full_name.trim().length < 2) {
      errors.full_name = 'Full name must be at least 2 characters long'
    }
    
    if (updateForm.email && updateForm.email.trim()) {
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(updateForm.email.trim())) {
        errors.email = 'Invalid email format'
      }
    }

    if (updateForm.username && updateForm.username.trim()) {
      const trimmedUsername = updateForm.username.trim()
      if (trimmedUsername.length < 3) {
        errors.username = 'Username must be at least 3 characters long'
      } else if (trimmedUsername.length > 50) {
        errors.username = 'Username must be less than 50 characters'
      } else {
        const usernameRegex = /^[a-zA-Z0-9_-]+$/
        if (!usernameRegex.test(trimmedUsername)) {
          errors.username = 'Username can only contain letters, numbers, underscores, and hyphens'
        }
      }
    }
    
    setValidationErrors(prev => ({ ...prev, ...errors }))
    return Object.keys(errors).length === 0
  }


  const validateNewPassword = (password: string) => {
    if (password.length < 1) {
      setValidationErrors(prev => ({
        ...prev,
        new_password: 'New password is required'
      }))
      return
    }
    
    if (password.length < 6) {
      setValidationErrors(prev => ({
        ...prev,
        new_password: 'Password must be at least 6 characters long'
      }))
    } else {
      setValidationErrors(prev => ({
        ...prev,
        new_password: ''
      }))
    }
  }

  const validateConfirmPassword = (confirmPassword: string) => {
    if (confirmPassword.length < 1) {
      setValidationErrors(prev => ({
        ...prev,
        confirm_password: 'Please confirm your password'
      }))
      return
    }
    
    if (confirmPassword !== passwordForm.new_password) {
      setValidationErrors(prev => ({
        ...prev,
        confirm_password: 'Passwords do not match'
      }))
    } else {
      setValidationErrors(prev => ({
        ...prev,
        confirm_password: ''
      }))
    }
  }

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      await notify.error('Validation Error', 'Please fix all validation errors before submitting.')
      return
    }
    
    setIsSubmitting(true)
    
    try {
      const response = await fetch('/api/users/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify(updateForm)
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        setShowUpdateModal(false)
        await notify.success('Success', 'Profile updated successfully!')
        
        // Update the local user state with new data
        if (data.data && data.data.user) {
          setUser(prev => prev ? {
            ...prev,
            name: data.data.user.name,
            email: data.data.user.email,
            contact_number: data.data.user.contact_number,
            id: data.data.user.id, // Update username
            account_id: data.data.user.account_id
          } : null)
        } else {
          console.error('Unexpected response structure:', data)
        }
      } else {
        await notify.error('Error', data.error || 'Failed to update profile. Please try again.')
      }
      
    } catch (error) {
      console.error('Network error:', error)
      await notify.error('Error', 'Failed to update profile. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    
    // Validate all fields before submission
    if (!passwordForm.old_password) {
      setValidationErrors(prev => ({ ...prev, old_password: 'Current password is required' }))
    }
    if (!passwordForm.new_password) {
      setValidationErrors(prev => ({ ...prev, new_password: 'New password is required' }))
    }
    if (!passwordForm.confirm_password) {
      setValidationErrors(prev => ({ ...prev, confirm_password: 'Please confirm your password' }))
    }
    
    // Check if there are any validation errors or empty required fields
    if (validationErrors.old_password || validationErrors.new_password || validationErrors.confirm_password ||
        !passwordForm.old_password || !passwordForm.new_password || !passwordForm.confirm_password) {
      await notify.error('Validation Error', 'Please fix all validation errors before submitting.')
      return
    }
    
    setIsSubmitting(true)
    
    try {
      const response = await fetch('/api/users/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          currentPassword: passwordForm.old_password,
          newPassword: passwordForm.new_password
        })
      })
      
      const data = await response.json()
      
      if (response.ok && data.success) {
        setShowPasswordModal(false)
        setPasswordForm({
          old_password: '',
          new_password: '',
          confirm_password: ''
        })
        await notify.success('Success', 'Password changed successfully!')
      } else {
        await notify.error('Error', data.error || 'Failed to change password. Please try again.')
      }
      
    } catch (error) {
      console.error('Network error:', error)
      await notify.error('Error', 'Failed to change password. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="">
      <div className="bg-white shadow-sm border-b">
        <div className="px-6 py-3">
          <h1 className="text-xl font-semibold text-gray-800">
            User Profile
          </h1>
        </div>
      </div>

      <div className="px-6 py-4">
        <div className="bg-white shadow-md rounded-lg p-4">
          <div className="flex items-center mb-4">
            <div className="w-16 h-16 bg-gray-300 rounded-full flex items-center justify-center">
              <span className="text-xl font-bold text-gray-600">
                {user.name ? user.name.charAt(0).toUpperCase() : user.id.charAt(0).toUpperCase()}
              </span>
            </div>
            <div className="ml-4">
              <h2 className="text-xl font-bold text-gray-800">{user.name || user.id}</h2>
              <p className="text-sm text-gray-600">{user.role}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <h3 className="text-md font-semibold text-gray-800 mb-3">Personal Information</h3>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600">Full Name</label>
                  <p className="text-sm text-gray-900">{user.name || 'N/A'}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600">Account ID</label>
                  <p className="text-sm text-gray-900">{user.account_id}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600">Email</label>
                  <p className="text-sm text-gray-900">{user.email || 'N/A'}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600">Contact Number</label>
                  <p className="text-sm text-gray-900">{user.contact_number || 'N/A'}</p>
                </div>
              </div>
            </div>

            <div>
              <h3 className="text-md font-semibold text-gray-800 mb-3">Account Information</h3>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-medium text-gray-600">Role</label>
                  <p className="text-sm text-gray-900">{user.role}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600">Username</label>
                  <p className="text-sm text-gray-900">{user.id}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600">Account ID</label>
                  <p className="text-sm text-gray-900">{user.account_id}</p>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600">Account Status</label>
                  <span className="px-2 py-1 inline-flex text-xs leading-4 font-semibold rounded-full bg-green-100 text-green-800">
                    Active
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 flex gap-3">
            <button 
              onClick={openUpdateModal}
              className="bg-blue-600 text-white px-4 py-2 text-sm rounded-md hover:bg-blue-700 transition-colors"
            >
              Update Profile
            </button>
            <button 
              onClick={openPasswordModal}
              className="bg-gray-600 text-white px-4 py-2 text-sm rounded-md hover:bg-gray-700 transition-colors"
            >
              Change Password
            </button>
          </div>
        </div>
      </div>

      {/* Update Profile Modal */}
      {showUpdateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96 max-w-md">
            <h3 className="text-lg font-semibold mb-4">Update Profile</h3>
            <form onSubmit={handleUpdateProfile}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Full Name</label>
                  <input
                    type="text"
                    value={updateForm.full_name}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, full_name: e.target.value }))}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                  {validationErrors.full_name && (
                    <p className="text-red-500 text-xs mt-1">{validationErrors.full_name}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Username</label>
                  <input
                    type="text"
                    value={updateForm.username}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, username: e.target.value }))}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    required
                  />
                  {validationErrors.username && (
                    <p className="text-red-500 text-xs mt-1">{validationErrors.username}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Email</label>
                  <input
                    type="email"
                    value={updateForm.email}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, email: e.target.value }))}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                  {validationErrors.email && (
                    <p className="text-red-500 text-xs mt-1">{validationErrors.email}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Contact Number</label>
                  <input
                    type="tel"
                    value={updateForm.contact_number}
                    onChange={(e) => setUpdateForm(prev => ({ ...prev, contact_number: e.target.value }))}
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Optional"
                  />
                  {validationErrors.contact_number && (
                    <p className="text-red-500 text-xs mt-1">{validationErrors.contact_number}</p>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowUpdateModal(false)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || Object.values(validationErrors).some(error => error !== '')}
                  className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Updating...' : 'Update'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Change Password Modal */}
      {showPasswordModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-96 max-w-md">
            <h3 className="text-lg font-semibold mb-4">Change Password</h3>
            <form onSubmit={handleChangePassword}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">Current Password</label>
                  <input
                    type="password"
                    value={passwordForm.old_password}
                    onChange={(e) => {
                      setPasswordForm(prev => ({ ...prev, old_password: e.target.value }))
                      if (!e.target.value.trim()) {
                        setValidationErrors(prev => ({ ...prev, old_password: 'Current password is required' }))
                      } else {
                        setValidationErrors(prev => ({ ...prev, old_password: '' }))
                      }
                    }}
                    required
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                  {validationErrors.old_password && (
                    <p className="text-red-500 text-xs mt-1">{validationErrors.old_password}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">New Password</label>
                  <input
                    type="password"
                    value={passwordForm.new_password}
                    onChange={(e) => {
                      setPasswordForm(prev => ({ ...prev, new_password: e.target.value }))
                      validateNewPassword(e.target.value)
                    }}
                    required
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                  {validationErrors.new_password && (
                    <p className="text-red-500 text-xs mt-1">{validationErrors.new_password}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700">Confirm New Password</label>
                  <input
                    type="password"
                    value={passwordForm.confirm_password}
                    onChange={(e) => {
                      setPasswordForm(prev => ({ ...prev, confirm_password: e.target.value }))
                      validateConfirmPassword(e.target.value)
                    }}
                    required
                    className="mt-1 block w-full border border-gray-300 rounded-md px-3 py-2 focus:outline-none focus:ring-blue-500 focus:border-blue-500"
                  />
                  {validationErrors.confirm_password && (
                    <p className="text-red-500 text-xs mt-1">{validationErrors.confirm_password}</p>
                  )}
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => setShowPasswordModal(false)}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || Object.values(validationErrors).some(error => error !== '') || 
                           !passwordForm.old_password || !passwordForm.new_password || !passwordForm.confirm_password}
                  className="px-4 py-2 text-sm bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
                >
                  {isSubmitting ? 'Changing...' : 'Change Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}

export default Profile
