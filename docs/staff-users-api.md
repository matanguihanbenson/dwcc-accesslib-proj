# Staff Users API Documentation

## Overview
This API provides STAFF users with access to user data for entry logging and basic user management operations. Unlike the main `/api/users` endpoint which is restricted to ADMIN and SUPER_ADMIN roles, these endpoints are accessible to STAFF users.

## Available Endpoints

### 1. GET `/api/staff/users/{account_id}` ⚡ **NEW - RECOMMENDED**
**Access:** STAFF, ADMIN, SUPER_ADMIN  
**Purpose:** Fast lookup of a single user by account_id (most efficient for entry logging)

#### Example:
```
GET /api/staff/users/STU2024001
GET /api/staff/users/43555
```

#### Response:
```json
{
  "success": true,
  "data": {
    "user": {
      "user_id": 4,
      "account_id": "43555",
      "full_name": "Coco Martin",
      "status": "INACTIVE",
      "department_name": "School of Information and Technology",
      "program_name": "Bachelor of Science in Information Technology",
      "display_name": "Coco Martin (43555)",
      "has_rfid": false
    },
    "found": true,
    "message": "User found successfully",
    "account_id": "43555"
  }
}
```

### 2. GET `/api/staff/users/rfid/{rfid_code}` ⚡ **NEW - RECOMMENDED**
**Access:** STAFF, ADMIN, SUPER_ADMIN  
**Purpose:** Fast lookup of a single user by RFID code

#### Example:
```
GET /api/staff/users/rfid/ABC123456
```

### 3. GET `/api/staff/users`
**Access:** STAFF, ADMIN, SUPER_ADMIN  
**Purpose:** List users with pagination and filtering

#### Query Parameters:
- `search` - Search by name, account_id, or email
- `userType` - Filter by user type (STUDENT, EMPLOYEE, ALUMNI, GUEST)
- `department` - Filter by department name
- `year_level` / `yearLevel` - Filter by year level
- `page` - Page number (default: 1)
- `limit` - Results per page (default: 20, max: 100)

**Note:** Returns users with ALL statuses (ACTIVE, INACTIVE, SUSPENDED, ARCHIVED). Check the `status` field in the response to determine user state.

#### Response:
```json
{
  "success": true,
  "data": {
    "users": [...],
    "pagination": {
      "page": 1,
      "limit": 20,
      "totalCount": 150,
      "totalPages": 8,
      "hasNextPage": true,
      "hasPreviousPage": false
    }
  }
}
```

### 2. GET `/api/staff/users/lookup`
**Access:** STAFF, ADMIN, SUPER_ADMIN  
**Purpose:** Lookup a single user by various identifiers

#### Query Parameters (one required):
- `id` - User's account_id (e.g., STU2024001)
- `user_id` - User's numeric ID
- `rfid` - User's RFID code
- `email` - User's email address

**Note:** Returns users with ALL statuses. Check the `status` field in the response.

#### Response:
```json
{
  "success": true,
  "data": {
    "user": {
      "user_id": 1,
      "account_id": "STU2024001",
      "full_name": "John Doe",
      "user_type": "STUDENT",
      "year_level": "1st Year",
      "department_name": "Computer Science",
      "program_name": "Bachelor of Science in Computer Science",
      "display_name": "John Doe (STU2024001)",
      "has_rfid": true
    },
    "found": true,
    "message": "User found successfully"
  }
}
```

### 3. POST `/api/staff/users/lookup`
**Access:** STAFF, ADMIN, SUPER_ADMIN  
**Purpose:** Batch lookup multiple users

#### Request Body:
```json
{
  "identifiers": ["STU2024001", "STU2024002", "STU2024003"],
  "type": "account_id"
}
```

#### Type Options:
- `account_id` - Account IDs
- `user_id` - Numeric user IDs
- `rfid_code` - RFID codes
- `email` - Email addresses

#### Response:
```json
{
  "success": true,
  "data": {
    "users": [...],
    "found_count": 2,
    "missing_identifiers": ["STU2024003"],
    "total_requested": 3,
    "identifier_type": "account_id"
  }
}
```

### 4. GET `/api/staff/users/search`
**Access:** STAFF, ADMIN, SUPER_ADMIN  
**Purpose:** Quick search users by name, ID, or email

#### Query Parameters:
- `q` or `query` - Search term (minimum 2 characters)
- `limit` - Max results (default: 10, max: 50)
- `userType` - Filter by user type
- `department` - Filter by department

#### Response:
```json
{
  "success": true,
  "data": {
    "users": [...],
    "count": 5,
    "query": "john",
    "limit": 10,
    "message": "Found 5 users matching \"john\""
  }
}
```

## Performance Comparison

### ⚡ New Recommended Endpoints vs Legacy
| Endpoint | Performance | Use Case | Response Time |
|----------|-------------|----------|---------------|
| `GET /api/staff/users/{account_id}` | **Fastest** | Entry logging by ID | ~10-20ms |
| `GET /api/staff/users/rfid/{rfid_code}` | **Fastest** | Entry logging by RFID | ~10-20ms |
| `GET /api/staff/users/lookup?id=` | Slower | Legacy support | ~30-50ms |
| `GET /api/staff/users` | Slowest | Bulk operations | ~100-200ms |

### 🎯 When to Use Each Endpoint
- **Entry Logging:** Use `/api/staff/users/{account_id}` or `/api/staff/users/rfid/{rfid_code}`
- **User Search:** Use `/api/staff/users/search?q=`
- **Bulk Operations:** Use `/api/staff/users` with pagination
- **Legacy Support:** Use `/api/staff/users/lookup` (deprecated)

## Key Features

### Security
- ✅ **Role-based access:** Only STAFF and above can access
- ✅ **All user statuses:** Returns users regardless of status (ACTIVE, INACTIVE, SUSPENDED, ARCHIVED)
- ✅ **Rate limiting:** Built-in limits to prevent abuse
- ✅ **Input validation:** Proper validation and sanitization

### Performance
- ✅ **Pagination:** Prevents large data dumps
- ✅ **Selective fields:** Returns only necessary user data
- ✅ **Indexed queries:** Uses database indexes for fast lookups
- ✅ **Batch operations:** Supports multiple user lookups

### User Experience
- ✅ **Multiple lookup methods:** ID, RFID, email support
- ✅ **Formatted responses:** Includes display-friendly fields
- ✅ **Clear error messages:** Helpful feedback for debugging
- ✅ **Search capabilities:** Flexible searching and filtering

## Usage Examples

### Entry Logging Validation
```javascript
// Validate user before logging entry
const response = await fetch('/api/staff/users/lookup?id=STU2024001', {
  credentials: 'include'
});
const data = await response.json();

if (data.user && data.found) {
  // User exists, proceed with entry logging
  console.log(`Found: ${data.user.full_name}`);
} else {
  // User not found, show error
  console.log('User not found');
}
```

### Auto-complete User Search
```javascript
// Search for users as user types
const response = await fetch('/api/staff/users/search?q=john&limit=5', {
  credentials: 'include'
});
const data = await response.json();

// Display suggestions
data.users.forEach(user => {
  console.log(user.display_name);
});
```

### Batch User Validation
```javascript
// Validate multiple users at once
const response = await fetch('/api/staff/users/lookup', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  credentials: 'include',
  body: JSON.stringify({
    identifiers: ['STU2024001', 'STU2024002'],
    type: 'account_id'
  })
});
```

## Migration Notes

### From `/api/library-users/lookup`
The new staff API provides the same functionality with enhanced features:
- Better error handling and response format
- Additional lookup methods (email, batch)
- More detailed user information
- Improved performance and caching

### Integration with Entry Monitoring
The StaffView component has been updated to use these new endpoints:
- User ID validation on blur
- RFID validation on blur
- Form submission validation
- All using the new `/api/staff/users/lookup` endpoint

This ensures STAFF users have reliable access to user data for entry logging operations.

