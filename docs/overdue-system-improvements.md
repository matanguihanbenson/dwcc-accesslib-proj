# Overdue System Improvements

## Summary
This document outlines the improvements made to the overdue book management system, allowing returned books with unpaid penalties to remain visible in the overdue page for payment tracking.

## Changes Made

### 1. Overdue API Modifications (`app/api/overdue/route.ts`)

**Problem**: When a book was returned, it immediately disappeared from the overdue page even if penalties were unpaid.

**Solution**: Modified the overdue API to include:
- Books that are overdue and unreturned
- Books that have been returned but have unpaid or partially paid penalties

**Key Changes**:
```typescript
// Now fetches overdueSettlement records
const overdueSettlements = await prisma.overdueSettlement.findMany({
  where: {
    transaction_type: 'BOOK',
    status: { in: ['PENDING', 'PARTIAL'] } // Show unpaid/partially paid only
  }
})

// Include both unreturned overdue books AND returned books with unpaid penalties
const overdueBooks = await prisma.bookTransaction.findMany({
  where: {
    OR: [
      { due_date: { lt: currentDate }, return_date: null }, // Unreturned overdue
      { transaction_id: { in: overdueSettlements.map(s => s.transaction_id) } } // Returned with penalties
    ]
  }
})
```

**New Fields Added to Response**:
- `is_returned`: Boolean indicating if book has been returned
- `settlement_id`: ID of the settlement record (if exists)
- `settlement_status`: PENDING, PARTIAL, or SETTLED
- `amount_paid`: Amount already paid toward penalty
- `remaining_balance`: Amount still owed

### 2. Payment History API (`app/api/overdue/payment-history/route.ts`)

**New API Endpoint**: `/api/overdue/payment-history`

**Purpose**: Fetch all payment settlement records with transaction details

**Features**:
- Filter by status: `SETTLED`, `PENDING`, `PARTIAL`, or `all`
- Filter by type: `BOOK`, `LOCKER`, or `all`
- Includes user information and transaction details
- Provides summary statistics (total penalties, paid amounts, balances)

**Response Structure**:
```typescript
{
  settlements: [
    {
      settlement_id: number,
      user: { full_name, email, account_id, ... },
      transaction_type: 'BOOK' | 'LOCKER',
      transaction_id: number,
      penalty_amount: number,
      amount_paid: number,
      remaining_balance: number,
      status: 'PENDING' | 'PARTIAL' | 'SETTLED',
      transaction_details: {
        book_title, book_author, borrow_date, due_date, return_date
        // or locker_number, borrow_time, return_time
      },
      created_at, settled_at, updated_at
    }
  ],
  summary: {
    total_settlements, total_penalty_amount, total_amount_paid,
    total_remaining_balance, settled_count, pending_count, partial_count
  }
}
```

### 3. Overdue Page UI Updates (`app/overdue/page.tsx`)

**New Features**:
- Added "Payment History" tab alongside "Overdue Books" and "Overdue Lockers"
- Displays comprehensive payment history table with:
  - Date of transaction
  - User information
  - Transaction type (BOOK/LOCKER)
  - Item details (book title or locker number)
  - Penalty amount
  - Amount paid
  - Remaining balance
  - Settlement status (color-coded badges)

**Tab Structure**:
```typescript
const [activeTab, setActiveTab] = useState<'books' | 'lockers' | 'history'>('books')
```

### 4. Book Return Workflow

**Current Workflow** (Already Implemented):
1. Staff receives returned book via `/api/borrowing-transactions/[id]/return`
2. System calculates penalty if overdue
3. Transaction status changes to `COMPLETED`
4. If penalty > 0, `OverdueSettlement` record is created with status `PENDING`
5. Book is marked as returned in transaction record
6. Book becomes available for borrowing again

**Payment Workflow**:
1. Staff views overdue page - sees both unreturned and returned books with unpaid penalties
2. Borrower can settle penalty later using `/api/overdue/settle` endpoint
3. Payment can be:
   - **Full payment**: Status changes to `SETTLED`, removed from overdue list
   - **Partial payment**: Status changes to `PARTIAL`, remains in overdue list
4. Payment history tracks all settlements in the "Payment History" tab

### 5. Existing Settlement API (`app/api/overdue/settle/route.ts`)

**Endpoint**: `/api/overdue/settle` (POST)

**Purpose**: Process penalty payments for overdue books/lockers

**Request Body**:
```typescript
{
  transaction_type: 'BOOK' | 'LOCKER',
  transaction_id: number,
  amount_paid: number
}
```

**Functionality**:
- Creates new `OverdueSettlement` record if doesn't exist
- Updates existing settlement with new payment
- Calculates remaining balance
- Updates status: `PENDING` → `PARTIAL` → `SETTLED`
- Records `processed_by` (staff member who processed payment)

## Benefits

### 1. **Improved Workflow**
- Staff can accept returned books without requiring immediate payment
- Borrowers can settle penalties at their convenience
- Clear tracking of who owes what

### 2. **Better Accountability**
- All penalties are tracked even after book return
- Payment history provides audit trail
- Staff can see settlement status at a glance

### 3. **Flexible Payment Options**
- Supports partial payments
- Multiple payment installments tracked automatically
- Clear remaining balance display

### 4. **Enhanced Reporting**
- Payment History tab shows all transactions
- Summary statistics for financial tracking
- Filter by status and transaction type

## Database Schema

### OverdueSettlement Table
```sql
model OverdueSettlement {
  settlement_id       Int                     @id @default(autoincrement())
  user_id             Int
  transaction_type    OverdueTransactionType  // BOOK or LOCKER
  transaction_id      Int
  penalty_amount      Decimal
  amount_paid         Decimal                 @default(0.00)
  remaining_balance   Decimal
  status              OverdueSettlementStatus // PENDING, PARTIAL, SETTLED
  settled_at          DateTime?
  processed_by        Int?
  notes               String?
  created_at          DateTime                @default(now())
  updated_at          DateTime                @updatedAt
}
```

## Usage Example

### Scenario: Borrower Returns Overdue Book

1. **Day 1**: Book is due
2. **Day 5**: Borrower returns book (4 days overdue, ₱40 penalty)
   - Staff clicks "Return" button
   - System creates `OverdueSettlement` with:
     - `penalty_amount`: ₱40
     - `amount_paid`: ₱0
     - `remaining_balance`: ₱40
     - `status`: `PENDING`
   - Book is returned and available for others
   - Record stays in "Overdue Books" tab with "Returned" badge

3. **Day 10**: Borrower pays ₱20 (partial payment)
   - Staff enters ₱20 in payment form
   - System updates settlement:
     - `amount_paid`: ₱20
     - `remaining_balance`: ₱20
     - `status`: `PARTIAL`
   - Record still visible in overdue list

4. **Day 15**: Borrower pays remaining ₱20
   - Staff enters ₱20
   - System updates settlement:
     - `amount_paid`: ₱40
     - `remaining_balance`: ₱0
     - `status`: `SETTLED`
     - `settled_at`: Current timestamp
   - Record removed from overdue list
   - Visible in "Payment History" tab

## Future Enhancements

1. **Automated Reminders**: Send notifications for unpaid penalties
2. **Payment Methods**: Track payment method (cash, online, etc.)
3. **Receipt Generation**: Generate payment receipts
4. **Penalty Waivers**: Allow admin to waive or adjust penalties
5. **Reporting**: Export payment history to Excel/PDF

## Testing Checklist

- [ ] Return overdue book - verify settlement record created
- [ ] Check overdue page shows returned book with penalty
- [ ] Make partial payment - verify status updates to PARTIAL
- [ ] Make full payment - verify status updates to SETTLED
- [ ] Verify book disappears from overdue list when settled
- [ ] Check Payment History tab shows all settlements
- [ ] Test filters in Payment History (status, type)
- [ ] Verify payment calculations are accurate
- [ ] Test with multiple partial payments
- [ ] Verify staff permissions (ADMIN, STAFF can process payments)

