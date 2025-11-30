# Institutional Book Borrowing Implementation Summary

## Overview
Added support for departments and offices to borrow books, in addition to individual library users.

## Database Changes

### Schema Updates (`prisma/schema.prisma`)
Modified the `BookTransaction` model to support institutional borrowing:

```prisma
model BookTransaction {
  // ... existing fields
  user_id                 Int?              // Made nullable
  department_id           Int?              // NEW - optional department
  office_id               Int?              // NEW - optional office  
  borrower_representative String?           // NEW - person representing dept/office
  // ... rest of fields
  
  user                    User?             // Made optional
  department              Department?       // NEW relation
  office                  Office?           // NEW relation
}
```

Also added `book_transactions BookTransaction[]` to both `Department` and `Office` models.

### Migration
Run the SQL migration manually:
```bash
mysql -u your_username -p your_database < migrations/add_institutional_borrowing.sql
```

Or execute the SQL statements in `migrations/add_institutional_borrowing.sql` directly in your MySQL client.

## Backend Changes

### API Updates (`/api/borrowing-transactions/route.ts`)

**POST Endpoint Updates:**
- Accepts `user_id`, `department_id`, OR `office_id` (at least one required)
- Accepts optional `borrower_representative` field
- Validates department/office existence and active status
- Checks for duplicate transactions per borrower type
- Includes department/office data in transaction response
- Updates admin notifications to show department/office info

**Request Body Examples:**

Individual User:
```json
{
  "isbn": "1234567890",
  "user_id": 123,
  "due_date": "2025-12-15",
  "condition_on_borrow": "GOOD",
  "notes": "Optional notes"
}
```

Department:
```json
{
  "isbn": "1234567890",
  "department_id": 5,
  "borrower_representative": "John Doe",
  "due_date": "2025-12-15",
  "condition_on_borrow": "GOOD",
  "notes": "Optional notes"
}
```

Office:
```json
{
  "isbn": "1234567890",
  "office_id": 3,
  "borrower_representative": "Jane Smith",
  "due_date": "2025-12-15",
  "condition_on_borrow": "GOOD",
  "notes": "Optional notes"
}
```

## Frontend Changes

### Borrow Books Page (`app/books/borrow/page.tsx`)

**New Features:**
- Three-tab interface for borrower selection:
  1. **Individual User Tab**: Account ID search (existing functionality)
  2. **Department Tab**: Dropdown select + optional representative name
  3. **Office Tab**: Dropdown select + optional representative name

**Data Fetching:**
- Uses existing `/api/departments?status=true` endpoint
- Uses existing `/api/offices?status=true` endpoint
- Fetches only active departments and offices

**UI Flow:**
1. Select borrower type tab (User/Department/Office)
2. Enter/select borrower information
3. Scan/enter book ISBN
4. Fill in transaction details (due date, condition, notes)
5. Submit request

**Validation:**
- Ensures book is selected
- Ensures appropriate borrower is selected based on active tab
- Validates user status (for individual users)
- Validates book availability
- Validates due date

## Features

### Individual User Borrowing
- Account ID search with auto-lookup
- Shows user status, type, department, program
- Validates user is ACTIVE before allowing submission

### Department Borrowing
- Dropdown list of active departments
- Optional representative name field
- Shows selected department info (name, code)
- Visual feedback with blue-themed card

### Office Borrowing
- Dropdown list of active offices
- Optional representative name field
- Shows selected office info (name, code)
- Visual feedback with purple-themed card

## Backward Compatibility
- All existing individual user borrowing functionality preserved
- Existing transactions remain unchanged
- APIs support both old (user_id only) and new (department/office) formats

## Admin Notifications
Updated to show appropriate borrower information:
- Individual: "John Doe (S241234) has requested to borrow..."
- Department: "Computer Science (CS) (Rep: John Doe) has requested to borrow..."
- Office: "Library Office (LIB) (Rep: Jane Smith) has requested to borrow..."

## Testing Checklist
- [ ] Run SQL migration to update database schema
- [ ] Test individual user borrowing (existing functionality)
- [ ] Test department borrowing with representative
- [ ] Test department borrowing without representative
- [ ] Test office borrowing with representative
- [ ] Test office borrowing without representative
- [ ] Verify admin notifications show correct borrower info
- [ ] Test duplicate transaction prevention for all borrower types
- [ ] Verify transaction history shows department/office borrowers

## Troubleshooting

### "departments.map is not a function" Error
The frontend has been updated to handle different API response formats:
```typescript
const departments = Array.isArray(departmentsResponse) 
  ? departmentsResponse 
  : (departmentsResponse?.data || [])
```

### Borrowing Transactions Showing 0
1. Ensure database migration has been run
2. Check that `user_id` is nullable in the database
3. Verify new columns exist: `department_id`, `office_id`, `borrower_representative`
4. Check Prisma client has been regenerated: `npx prisma generate`

### Migration Issues
If `prisma migrate dev` fails, use the manual SQL migration:
- File: `migrations/add_institutional_borrowing.sql`
- Execute directly in MySQL client or via command line

## Files Modified
1. `prisma/schema.prisma` - Schema updates
2. `app/api/borrowing-transactions/route.ts` - Backend logic
3. `app/books/borrow/page.tsx` - Frontend UI with tabs
4. `lib/services/book.service.ts` - Already fixed for author display

## Files Created
1. `migrations/add_institutional_borrowing.sql` - Manual migration
2. `INSTITUTIONAL_BORROWING_SUMMARY.md` - This file

## Next Steps
1. Run the database migration
2. Test all three borrowing types
3. Update any reports/dashboards to show department/office borrowers
4. Consider adding filters in transaction history for borrower type
5. Update documentation for library staff on how to use new features
