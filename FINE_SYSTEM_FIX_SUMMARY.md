# Fine System Fix Summary

## Problem
The fine calculation system was using **hardcoded values** instead of reading from the database system settings. This meant changes to fine settings in the UI had no effect on actual fine calculations.

## Issues Fixed

### 1. Book Fines (app/api/overdue/route.ts)
**Before:**
- Hardcoded: 10 pesos per day
- No grace period applied
- No maximum fine enforcement

**After:**
- Reads `book_fine_per_day` from system_config
- Reads `grace_period_days` from system_config
- Reads `max_book_fine` from system_config
- Grace period is applied before calculating fines
- Maximum fine cap is enforced

### 2. Locker Fines (app/api/overdue/route.ts)
**Before:**
- Hardcoded: 20 pesos per hour
- Hardcoded: 2 hours grace period
- No maximum fine enforcement

**After:**
- Reads `locker_fine_per_hour` from system_config
- Reads `grace_period_hours` from system_config
- Reads `max_locker_fine` from system_config
- Grace period is applied before calculating fines
- Maximum fine cap is enforced

### 3. Locker Return Penalties (app/api/locker-transactions/[transaction_id]/return/route.ts)
**Before:**
- Hardcoded: 20 pesos per hour
- Hardcoded: 2 hours grace period
- No maximum fine enforcement

**After:**
- Reads fine settings from system_config
- Applies grace period correctly
- Enforces maximum fine cap

### 4. Book Borrowing Due Date (app/api/borrowing-transactions/[transaction_id]/approve/route.ts)
**Before:**
- Hardcoded: 14 days borrowing period

**After:**
- Reads `grace_period_days` from system_config
- Sets due date based on configured grace period

## How It Works Now

### For Books:
1. When a book is borrowed, the due date is set to current date + grace period (from settings)
2. When calculating penalties:
   - Days overdue = (current date - due date) - grace period
   - Penalty = min(days overdue × book_fine_per_day, max_book_fine)

### For Lockers:
1. When calculating penalties:
   - Hours overdue = hours used - grace period hours
   - Penalty = min(ceil(hours overdue) × locker_fine_per_hour, max_locker_fine)

## Configuration

Library admins can now modify these settings in the **Overdues page → Fine Settings tab**:

- **Book Fine per Day (₱)**: How much to charge per day overdue
- **Max Book Fine (₱)**: Maximum penalty cap for books
- **Book Grace Period (days)**: Days before fines start accruing (also used as borrowing period)
- **Locker Fine per Hour (₱)**: How much to charge per hour overdue
- **Max Locker Fine (₱)**: Maximum penalty cap for lockers
- **Locker Grace Period (hours)**: Hours of free use before fines start accruing

## Testing Recommendations

1. **Test Book Fines:**
   - Change book fine settings
   - Manually update a book transaction's due_date in the database to a past date
   - Check if penalties on the overdues page match your settings
   - Verify maximum fine is not exceeded

2. **Test Locker Fines:**
   - Change locker fine settings
   - Manually update a locker transaction's borrow_time in the database to hours ago
   - Check if penalties match your settings
   - Verify maximum fine is not exceeded

3. **Test Grace Periods:**
   - Change grace period settings
   - Verify that items within grace period show 0 penalty
   - Verify that items past grace period calculate correctly

4. **Test Book Borrowing:**
   - Change book grace period
   - Approve a new book borrowing request
   - Verify the due_date matches current date + your configured grace period

## Database Settings

Settings are stored in the `SystemConfig` table with these keys:
- `book_fine_per_day`
- `locker_fine_per_hour`
- `max_book_fine`
- `max_locker_fine`
- `grace_period_days`
- `grace_period_hours`

Default values are used if settings are not found in the database.
