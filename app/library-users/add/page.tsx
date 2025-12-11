'use client'

import { useState, useEffect, useMemo } from 'react'
import { useSession } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { UserRole, UserType } from '@/types'
import { notify } from '@/lib/notification'

export default function AddLibraryUserPage() {
  const { data: session, status } = useSession()
  const router = useRouter()
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    middle_name: '',
    suffix: '',
    account_id: '',
    user_type: 'STUDENT' as UserType,
    email: '',
    student_category: '',
    basic_ed_level: '',
    department_id: '',
    program_id: '',
    office_id: '',
    grade_level_id: '',
    section_id: '',
    strand_id: '',
    year_level: '',
    contact_number: '',
    rfid_code: '',
    purpose: '',
    status: 'ACTIVE'
  })
  const [submitting, setSubmitting] = useState(false)
  const [departments, setDepartments] = useState<any[]>([])
  const [programs, setPrograms] = useState<any[]>([])
  const [offices, setOffices] = useState<any[]>([])
  const [gradeLevels, setGradeLevels] = useState<any[]>([])
  const [sections, setSections] = useState<any[]>([])
  const [strands, setStrands] = useState<any[]>([])
  const [authReady, setAuthReady] = useState(false)
  const [accountIdStatus, setAccountIdStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle')
  const [checkingTimer, setCheckingTimer] = useState<NodeJS.Timeout | null>(null)
  const isFormValid = useMemo(() => {
    const hasBasicFields =
      formData.first_name.trim() !== '' &&
      formData.last_name.trim() !== '' &&
      formData.account_id.trim() !== '' &&
      formData.user_type.trim() !== '' &&
      formData.status.trim() !== ''

    if (!hasBasicFields) return false

    if (formData.user_type === 'STUDENT') {
      if (formData.student_category === 'COLLEGE') {
        return (
          formData.department_id?.toString().trim() !== '' &&
          formData.program_id?.toString().trim() !== '' &&
          formData.year_level.trim() !== ''
        )
      }

      if (formData.student_category === 'BASIC_EDUCATION') {
        const hasBase =
          formData.basic_ed_level.trim() !== '' &&
          formData.grade_level_id?.toString().trim() !== ''

        if (!hasBase) return false

        const selectedGrade = gradeLevels.find(
          (g) => g.grade_level_id === formData.grade_level_id
        )

        const isSeniorHigh = selectedGrade?.education_level === 'SENIOR_HIGH'

        if (isSeniorHigh) {
          return (
            formData.strand_id?.toString().trim() !== '' &&
            formData.section_id?.toString().trim() !== ''
          )
        }

        return formData.section_id?.toString().trim() !== ''
      }
    }

    if (formData.user_type === 'EMPLOYEE') {
      return (
        (formData.department_id?.toString().trim() || '').length > 0 ||
        (formData.office_id?.toString().trim() || '').length > 0
      )
    }

    if (formData.user_type === 'ALUMNI') {
      return (
        formData.department_id?.toString().trim() !== '' &&
        formData.program_id?.toString().trim() !== ''
      )
    }

    return true
  }, [formData, gradeLevels])

  useEffect(() => {
    const checkAuth = async () => {
      if (status === 'loading') {
        return
      }

      if (status === 'authenticated' && session?.user) {
        const userRole = session.user.role as UserRole
        if (userRole !== UserRole.SUPER_ADMIN && userRole !== UserRole.ADMIN) {
          router.push('/dashboard')
          return
        }
        setAuthReady(true)
      } else {
        router.push('/login')
        return
      }
    }

    checkAuth()
  }, [session, status, router])

  useEffect(() => {
    if (authReady) {
      fetchDepartments()
      fetchOffices()
    }
  }, [authReady])

  const fetchDepartments = async () => {
    try {
      const response = await fetch('/api/departments', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      
      if (response.ok) {
        const result = await response.json()
        setDepartments(result.data || [])
      }
    } catch (error) {
      console.error('Error fetching departments:', error)
    }
  }

  const fetchOffices = async () => {
    try {
      const response = await fetch('/api/offices', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      
      if (response.ok) {
        const result = await response.json()
        setOffices(result.data || [])
      }
    } catch (error) {
      console.error('Error fetching offices:', error)
    }
  }

  const fetchPrograms = async (departmentId: string) => {
    try {
      const response = await fetch(`/api/programs?departmentId=${departmentId}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      
      if (response.ok) {
        const result = await response.json()
        setPrograms(result.data || [])
      }
    } catch (error) {
      console.error('Error fetching programs:', error)
    }
  }

  const fetchGradeLevels = async (educationLevel: string) => {
    try {
      const response = await fetch(`/api/grade-levels?education_level=${educationLevel}`, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      
      if (response.ok) {
        const result = await response.json()
        const grades = Array.isArray(result) ? result : (result.data || [])
        setGradeLevels(grades)
      }
    } catch (error) {
      console.error('Error fetching grade levels:', error)
    }
  }

  const fetchStrands = async () => {
    try {
      const response = await fetch('/api/strands', {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      
      if (response.ok) {
        const result = await response.json()
        const strandsData = Array.isArray(result) ? result : (result.data || [])
        setStrands(strandsData)
      }
    } catch (error) {
      console.error('Error fetching strands:', error)
    }
  }

  const fetchSections = async (gradeLevelId: string, strandId?: string) => {
    try {
      let url = `/api/student-sections?grade_level_id=${gradeLevelId}`
      if (strandId) {
        url += `&strand_id=${strandId}`
      }
      
      const response = await fetch(url, {
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
        },
      })
      
      if (response.ok) {
        const result = await response.json()
        const sectionsData = Array.isArray(result) ? result : (result.data || [])
        setSections(sectionsData)
      }
    } catch (error) {
      console.error('Error fetching sections:', error)
    }
  }

  const checkAccountIdAvailability = async (accountId: string) => {
    if (!accountId || accountId.length < 2) {
      setAccountIdStatus('idle')
      return
    }

    try {
      setAccountIdStatus('checking')
      const response = await fetch(`/api/library-users/check-account-id?account_id=${encodeURIComponent(accountId)}`, {
        credentials: 'include'
      })
      
      if (response.ok) {
        const data = await response.json()
        setAccountIdStatus(data.available ? 'available' : 'taken')
      } else {
        setAccountIdStatus('idle')
      }
    } catch (error) {
      console.error('Error checking account ID:', error)
      setAccountIdStatus('idle')
    }
  }

  // Helper function to capitalize first letter of each word
  const capitalizeWords = (str: string): string => {
    if (!str) return ''
    return str
      .split(' ')
      .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ')
  }

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => {
      // Capitalize name fields
      let processedValue = value
      if (field === 'first_name' || field === 'middle_name' || field === 'last_name' || field === 'suffix') {
        processedValue = capitalizeWords(value)
      }

      const newData = {
        ...prev,
        [field]: processedValue
      }
      
      // Auto-populate email when first name or last name changes
      if (field === 'first_name' || field === 'last_name') {
        const firstName = field === 'first_name' ? processedValue : prev.first_name
        const lastName = field === 'last_name' ? processedValue : prev.last_name
        
        if (firstName && lastName) {
          // Convert to lowercase, remove spaces, and format as firstname.lastname@dwcc.edu.ph
          const formattedFirstName = firstName.toLowerCase().trim().replace(/\s+/g, '')
          const formattedLastName = lastName.toLowerCase().trim().replace(/\s+/g, '')
          newData.email = `${formattedFirstName}.${formattedLastName}@dwcc.edu.ph`
        }
      }
      
      // Reset dependent fields when user type changes
      if (field === 'user_type') {
        newData.student_category = ''
        newData.basic_ed_level = ''
        newData.department_id = ''
        newData.program_id = ''
        newData.grade_level_id = ''
        newData.section_id = ''
        newData.strand_id = ''
        newData.year_level = ''
      }

      // Reset Basic Education fields when student category changes
      if (field === 'student_category') {
        newData.basic_ed_level = ''
        newData.department_id = ''
        newData.program_id = ''
        newData.grade_level_id = ''
        newData.section_id = ''
        newData.strand_id = ''
        newData.year_level = ''
      }

      // Reset grade level, section, strand when education level changes
      if (field === 'basic_ed_level') {
        newData.grade_level_id = ''
        newData.section_id = ''
        newData.strand_id = ''
      }

      // Reset section and strand when grade level changes
      if (field === 'grade_level_id') {
        newData.section_id = ''
        newData.strand_id = ''
      }

      // Reset section when strand changes
      if (field === 'strand_id') {
        newData.section_id = ''
      }

      // Reset department fields when switching to Basic Education
      if (field === 'department_id') {
        newData.program_id = ''
      }
      
      return newData
    })

    // Real-time validation for account_id
    if (field === 'account_id') {
      if (checkingTimer) {
        clearTimeout(checkingTimer)
      }
      
      if (value.length < 2) {
        setAccountIdStatus('idle')
      } else {
        setAccountIdStatus('checking')
        const timer = setTimeout(() => {
          checkAccountIdAvailability(value)
        }, 500) // 500ms debounce
        setCheckingTimer(timer)
      }
    }
  }


  // Fetch programs when department changes
  // Cleanup timer on unmount
  useEffect(() => {
    return () => {
      if (checkingTimer) {
        clearTimeout(checkingTimer)
      }
    }
  }, [checkingTimer])

  useEffect(() => {
    if (formData.department_id) {
      fetchPrograms(formData.department_id)
      setFormData(prev => ({ ...prev, program_id: '' }))
    } else {
      setPrograms([])
    }
  }, [formData.department_id])

  // Fetch grade levels when Basic Education level changes
  useEffect(() => {
    if (formData.basic_ed_level) {
      fetchGradeLevels(formData.basic_ed_level)
    } else {
      setGradeLevels([])
    }
  }, [formData.basic_ed_level])

  // Fetch strands when Senior High is selected
  useEffect(() => {
    const selectedGrade = gradeLevels.find(g => g.grade_level_id === formData.grade_level_id)
    if (selectedGrade && selectedGrade.education_level === 'SENIOR_HIGH') {
      fetchStrands()
    } else {
      setStrands([])
      setFormData(prev => ({ ...prev, strand_id: '' }))
    }
  }, [formData.grade_level_id, gradeLevels])

  // Fetch sections when grade level is selected (and strand if required)
  useEffect(() => {
    if (formData.grade_level_id) {
      const selectedGrade = gradeLevels.find(g => g.grade_level_id === formData.grade_level_id)
      if (selectedGrade && selectedGrade.education_level === 'SENIOR_HIGH') {
        // Senior High requires strand selection
        if (formData.strand_id) {
          fetchSections(formData.grade_level_id, formData.strand_id)
        } else {
          setSections([])
        }
      } else {
        // Other levels don't need strand
        fetchSections(formData.grade_level_id)
      }
    } else {
      setSections([])
    }
  }, [formData.grade_level_id, formData.strand_id, gradeLevels])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      setSubmitting(true)
      notify.loading('Creating user...', 'Please wait while we save the record')
      
      // Construct full_name from name parts
      const full_name = (() => {
        const nameParts = [formData.first_name, formData.middle_name, formData.last_name]
          .filter(part => part.trim())
          .join(' ')
        
        return formData.suffix && formData.suffix.trim()
          ? `${nameParts}, ${formData.suffix.trim()}`
          : nameParts
      })()

      const response = await fetch('/api/library-users', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          ...formData,
          full_name,
          department_id: formData.department_id ? parseInt(formData.department_id) : null,
          program_id: formData.program_id ? parseInt(formData.program_id) : null,
          office_id: formData.office_id ? parseInt(formData.office_id) : null,
        }),
      })
      
      if (response.ok) {
        const result = await response.json()
        notify.close()
        await notify.success('User Created', 'The library user has been added successfully.')
        router.push('/library-users')
      } else {
        const error = await response.json()
        notify.close()
        await notify.error('Failed to Create User', error.error || error.message || 'Unknown error')
      }
    } catch (error) {
      notify.close()
      await notify.error('Network Error', 'An error occurred while creating the user.')
    } finally {
      setSubmitting(false)
    }
  }

  if (!authReady) {
    return (
      <div className="px-6 py-4">
        <div className="flex items-center justify-center h-64">
          <div className="text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-2"></div>
            <div className="text-sm text-gray-600">Checking authentication...</div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <>
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="px-6 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => router.back()}
                className="text-gray-600 hover:text-gray-900 transition-colors"
              >
                <i className="fas fa-arrow-left text-lg"></i>
              </button>
              <div>
                <h1 className="text-xl font-semibold text-gray-800">
                  Add Library User
                </h1>
                {/* Breadcrumb */}
                <nav className="flex items-center space-x-2 text-sm text-gray-500 mt-1">
                  <span>Library Users</span>
                  <i className="fas fa-chevron-right text-xs"></i>
                  <span className="text-gray-900 font-medium">Add User</span>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="px-6 py-4">
        <Card>
            <CardHeader>
              <CardTitle>Create New Library User</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <Input
                    label={<>First Name <span className="text-red-500">*</span></>}
                    placeholder="Enter first name"
                    value={formData.first_name}
                    onChange={(e) => handleInputChange('first_name', e.target.value)}
                    required
                  />
                  <Input
                    label={<>Last Name <span className="text-red-500">*</span></>}
                    placeholder="Enter last name"
                    value={formData.last_name}
                    onChange={(e) => handleInputChange('last_name', e.target.value)}
                    required
                  />
                  <Input
                    label="Middle Name (Optional)"
                    placeholder="Enter middle name"
                    value={formData.middle_name}
                    onChange={(e) => handleInputChange('middle_name', e.target.value)}
                  />
                  <Input
                    label="Suffix (Optional)"
                    placeholder="Jr., Sr., III, etc."
                    value={formData.suffix}
                    onChange={(e) => handleInputChange('suffix', e.target.value)}
                    maxLength={10}
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="relative">
                    <Input
                      label={<>ID Number <span className="text-red-500">*</span></>}
                      placeholder="Enter ID number"
                      value={formData.account_id}
                      onChange={(e) => handleInputChange('account_id', e.target.value)}
                      required
                      error={accountIdStatus === 'taken' ? 'This ID Number is already taken' : undefined}
                    />
                    {formData.account_id.length >= 2 && (
                      <div className="absolute right-3 top-9 flex items-center">
                        {accountIdStatus === 'checking' && (
                          <div className="flex items-center text-gray-500 text-sm">
                            <i className="fas fa-spinner fa-spin mr-1"></i>
                            <span>Checking...</span>
                          </div>
                        )}
                        {accountIdStatus === 'available' && (
                          <div className="flex items-center text-green-600 text-sm font-medium">
                            <i className="fas fa-check-circle mr-1"></i>
                            <span>Available</span>
                          </div>
                        )}
                        {accountIdStatus === 'taken' && (
                          <div className="flex items-center text-red-600 text-sm font-medium">
                            <i className="fas fa-times-circle mr-1"></i>
                            <span>Already exists</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  <Input
                    label="Email"
                    type="email"
                    placeholder="Enter email address"
                    value={formData.email}
                    onChange={(e) => handleInputChange('email', e.target.value)}
                  />
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      User Type <span className="text-red-500">*</span>
                    </label>
                    <select 
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      value={formData.user_type}
                      onChange={(e) => handleInputChange('user_type', e.target.value)}
                      required
                    >
                      <option value="">Select user type</option>
                      <option value="STUDENT">Student</option>
                      <option value="EMPLOYEE">Employee</option>
                      <option value="ALUMNI">Alumni</option>
                      <option value="GUEST">Guest</option>
                    </select>
                  </div>
                  <Input
                    label="Contact Number"
                    placeholder="Enter contact number"
                    value={formData.contact_number}
                    onChange={(e) => {
                      const value = e.target.value
                      // Allow only numbers
                      if (value === '' || /^[0-9]+$/.test(value)) {
                        handleInputChange('contact_number', value)
                      }
                    }}
                  />
                  <Input
                    label="RFID Code"
                    placeholder="Enter RFID code"
                    value={formData.rfid_code}
                    onChange={(e) => handleInputChange('rfid_code', e.target.value)}
                  />
                </div>

                {/* Conditional Fields Based on User Type */}
                {formData.user_type === 'STUDENT' && (
                  <div className="space-y-4">
                    {/* Student Category Selection */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Student Category <span className="text-red-500">*</span>
                        </label>
                        <select 
                          className="w-full px-3 py-2 border border-gray-300 rounded-md"
                          value={formData.student_category}
                          onChange={(e) => handleInputChange('student_category', e.target.value)}
                          required
                        >
                          <option value="">Select Category</option>
                          <option value="COLLEGE">College</option>
                          <option value="BASIC_EDUCATION">Basic Education</option>
                        </select>
                      </div>
                    </div>

                    {/* College Student Fields */}
                    {formData.student_category === 'COLLEGE' && (
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Department <span className="text-red-500">*</span>
                          </label>
                          <select 
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            value={formData.department_id}
                            onChange={(e) => handleInputChange('department_id', e.target.value)}
                            required
                          >
                            <option value="">Select Department</option>
                            {departments.map((dept) => (
                              <option key={dept.department_id} value={dept.department_id}>
                                {dept.name} ({dept.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Program <span className="text-red-500">*</span>
                          </label>
                          <select 
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            value={formData.program_id}
                            onChange={(e) => handleInputChange('program_id', e.target.value)}
                            disabled={!formData.department_id}
                            required
                          >
                            <option value="">Select Program</option>
                            {programs.map((program) => (
                              <option key={program.program_id} value={program.program_id}>
                                {program.name} ({program.code})
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-2">
                            Year Level <span className="text-red-500">*</span>
                          </label>
                          <select 
                            className="w-full px-3 py-2 border border-gray-300 rounded-md"
                            value={formData.year_level}
                            onChange={(e) => handleInputChange('year_level', e.target.value)}
                            required
                          >
                            <option value="">Select Year Level</option>
                            <option value="1st Year">1st Year</option>
                            <option value="2nd Year">2nd Year</option>
                            <option value="3rd Year">3rd Year</option>
                            <option value="4th Year">4th Year</option>
                            <option value="5th Year">5th Year</option>
                            <option value="1st Year Graduate">1st Year Graduate</option>
                            <option value="2nd Year Graduate">2nd Year Graduate</option>
                            <option value="3rd Year Graduate">3rd Year Graduate</option>
                            <option value="Thesis Writing">Thesis Writing</option>
                            <option value="Dissertation Writing">Dissertation Writing</option>
                          </select>
                        </div>
                      </div>
                    )}

                    {/* Basic Education Student Fields */}
                    {formData.student_category === 'BASIC_EDUCATION' && (
                      <div className="space-y-4">
                        {/* Education Level */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                              Education Level <span className="text-red-500">*</span>
                            </label>
                            <select 
                              className="w-full px-3 py-2 border border-gray-300 rounded-md"
                              value={formData.basic_ed_level}
                              onChange={(e) => handleInputChange('basic_ed_level', e.target.value)}
                              required
                            >
                              <option value="">Select Education Level</option>
                              <option value="KINDERGARTEN">Kindergarten</option>
                              <option value="ELEMENTARY">Elementary</option>
                              <option value="JUNIOR_HIGH">Junior High School</option>
                              <option value="SENIOR_HIGH">Senior High School</option>
                            </select>
                          </div>
                        </div>

                        {/* Grade Level, Strand (if Senior High), Section */}
                        {formData.basic_ed_level && (
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                              <label className="block text-sm font-medium text-gray-700 mb-2">
                                Grade Level <span className="text-red-500">*</span>
                              </label>
                              <select 
                                className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                value={formData.grade_level_id}
                                onChange={(e) => handleInputChange('grade_level_id', e.target.value)}
                                required
                              >
                                <option value="">Select Grade Level</option>
                                {gradeLevels.map((grade) => (
                                  <option key={grade.grade_level_id} value={grade.grade_level_id}>
                                    {grade.name} ({grade.code})
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Strand - Only for Senior High */}
                            {formData.grade_level_id && gradeLevels.find(g => g.grade_level_id === formData.grade_level_id)?.education_level === 'SENIOR_HIGH' && (
                              <div>
                                <label className="block text-sm font-medium text-gray-700 mb-2">
                                  Strand <span className="text-red-500">*</span>
                                </label>
                                <select 
                                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                  value={formData.strand_id}
                                  onChange={(e) => handleInputChange('strand_id', e.target.value)}
                                  required
                                >
                                  <option value="">Select Strand</option>
                                  {strands.map((strand) => (
                                    <option key={strand.strand_id} value={strand.strand_id}>
                                      {strand.name} ({strand.code})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            )}

                            {/* Section */}
                            {formData.grade_level_id && (
                              gradeLevels.find(g => g.grade_level_id === formData.grade_level_id)?.education_level === 'SENIOR_HIGH' 
                                ? formData.strand_id && (
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                      Section <span className="text-red-500">*</span>
                                    </label>
                                    <select 
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                      value={formData.section_id}
                                      onChange={(e) => handleInputChange('section_id', e.target.value)}
                                      required
                                    >
                                      <option value="">Select Section</option>
                                      {sections.map((section) => (
                                        <option key={section.section_id} value={section.section_id}>
                                          {section.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )
                                : (
                                  <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-2">
                                      Section <span className="text-red-500">*</span>
                                    </label>
                                    <select 
                                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                                      value={formData.section_id}
                                      onChange={(e) => handleInputChange('section_id', e.target.value)}
                                      required
                                    >
                                      <option value="">Select Section</option>
                                      {sections.map((section) => (
                                        <option key={section.section_id} value={section.section_id}>
                                          {section.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                )
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Employee Fields */}
                {formData.user_type === 'EMPLOYEE' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Department
                      </label>
                      <select 
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                        value={formData.department_id}
                        onChange={(e) => handleInputChange('department_id', e.target.value)}
                      >
                        <option value="">Select Department</option>
                        {departments.map((dept) => (
                          <option key={dept.department_id} value={dept.department_id}>
                            {dept.name} ({dept.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Office
                      </label>
                      <select 
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                        value={formData.office_id}
                        onChange={(e) => handleInputChange('office_id', e.target.value)}
                      >
                        <option value="">Select Office</option>
                        {offices.map((office) => (
                          <option key={office.office_id} value={office.office_id}>
                            {office.name} ({office.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Alumni Fields */}
                {formData.user_type === 'ALUMNI' && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Department
                      </label>
                      <select 
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                        value={formData.department_id}
                        onChange={(e) => handleInputChange('department_id', e.target.value)}
                      >
                        <option value="">Select Department</option>
                        {departments.map((dept) => (
                          <option key={dept.department_id} value={dept.department_id}>
                            {dept.name} ({dept.code})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Program
                      </label>
                      <select 
                        className="w-full px-3 py-2 border border-gray-300 rounded-md"
                        value={formData.program_id}
                        onChange={(e) => handleInputChange('program_id', e.target.value)}
                        disabled={!formData.department_id}
                      >
                        <option value="">Select Program</option>
                        {programs.map((program) => (
                          <option key={program.program_id} value={program.program_id}>
                            {program.name} ({program.code})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {/* Purpose and Status */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input
                    label="Purpose"
                    placeholder="Enter purpose (e.g., Research, Reading)"
                    value={formData.purpose}
                    onChange={(e) => handleInputChange('purpose', e.target.value)}
                  />
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Status <span className="text-red-500">*</span>
                    </label>
                    <select 
                      className="w-full px-3 py-2 border border-gray-300 rounded-md"
                      value={formData.status}
                      onChange={(e) => handleInputChange('status', e.target.value)}
                      required
                    >
                      <option value="">Select status</option>
                      <option value="ACTIVE">Active</option>
                      <option value="INACTIVE">Inactive</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end space-x-3 pt-4">
                  <Button 
                    type="button"
                    variant="outline" 
                    onClick={() => router.back()}
                    disabled={submitting}
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={
                      submitting ||
                      !isFormValid ||
                      accountIdStatus === 'taken' ||
                      accountIdStatus === 'checking'
                    }
                  >
                    {submitting ? 'Adding...' : 'Add User'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
      </div>
    </>
  )
}
