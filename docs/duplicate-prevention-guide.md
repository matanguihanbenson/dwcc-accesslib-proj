# Duplicate Submission Prevention System

This document explains how to use the comprehensive duplicate submission prevention system implemented in the DWCC AccessLib application.

## Overview

The system provides both server-side and client-side protection against duplicate submissions across all forms and operations including:

- Adding books
- Creating users
- Processing transactions
- Admin operations
- And all other form submissions

## Server-Side Protection

### 1. Middleware Integration

All API routes are protected with the `withDuplicatePreventionByBody` middleware:

```typescript
import { withDuplicatePreventionByBody } from "@/lib/duplicate-prevention";

// For routes that require duplicate prevention
export const POST = withDuplicatePreventionByBody(
  async (request) => {
    // Your route logic here
  },
  {
    keyFields: ["title", "isbn"], // Specific fields to check for duplicates
    timeWindow: 10000, // 10 seconds prevention window
  }
);
```

### 2. Database-Level Duplicate Checks

For critical operations, additional database-level duplicate prevention:

```typescript
import { withDatabaseDuplicateCheck } from "@/lib/duplicate-prevention";

export const POST = withDatabaseDuplicateCheck(
  async (request) => {
    // Your route logic here
  },
  {
    model: "book",
    checkFields: ["isbn"],
    errorMessage: "A book with this ISBN already exists",
  }
);
```

### 3. Current Protected Routes

The following routes have duplicate prevention implemented:

#### Books Management

- `POST /api/books` - Adding new books (10s window)
- `PATCH /api/books/[id]` - Updating books (5s window)

#### User Management

- `POST /api/library-users` - Creating users (15s window)
- `POST /api/admin-accounts` - Creating admin accounts (15s window)
- `PATCH /api/library-users/[id]` - Updating users (5s window)

#### Transactions

- `POST /api/borrowing-transactions` - Creating borrow requests (10s window)
- `PATCH /api/borrowing-transactions/[id]/approve` - Approving transactions (10s window)
- `PATCH /api/borrowing-transactions/[id]/return` - Processing returns (5s window)

#### Other Operations

- `POST /api/departments` - Creating departments (10s window)
- `POST /api/programs` - Creating programs (10s window)

## Client-Side Protection

### 1. Form Submission Hook

Use the `useFormSubmission` hook in React components:

```typescript
import { useFormSubmission } from "@/lib/hooks/useFormSubmission";

function MyForm() {
  const formSubmission = useFormSubmission({
    preventDuplicates: true,
    timeout: 5000, // 5 second cooldown
    onDuplicateAttempt: () => {
      toast.error("Please wait before submitting again");
    },
  });

  const handleSubmit = async () => {
    await formSubmission.handleSubmit(async () => {
      // Your API call here
      const response = await fetch("/api/books", {
        method: "POST",
        body: JSON.stringify(formData),
      });
      return response.json();
    });
  };

  return (
    <form onSubmit={handleSubmit}>
      <button
        type="submit"
        disabled={formSubmission.isSubmitting || formSubmission.isDisabled}
      >
        {formSubmission.isSubmitting ? "Submitting..." : "Submit"}
      </button>
    </form>
  );
}
```

### 2. Protected Button Component

Use the `ProtectedButton` component for actions with built-in cooldown:

```typescript
import { ProtectedButton } from "@/lib/hooks/useFormSubmission";

function MyComponent() {
  const handleAction = async () => {
    await fetch("/api/some-action", { method: "POST" });
  };

  return (
    <ProtectedButton
      onClick={handleAction}
      cooldownPeriod={3000} // 3 second cooldown
      className="bg-blue-500 text-white px-4 py-2 rounded"
    >
      Perform Action
    </ProtectedButton>
  );
}
```

### 3. Protected Form Component

Use the `ProtectedForm` wrapper for automatic form protection:

```typescript
import { ProtectedForm } from "@/lib/hooks/useFormSubmission";

function MyForm() {
  const handleSubmit = async (event: React.FormEvent) => {
    // Form submission logic
    const formData = new FormData(event.target as HTMLFormElement);
    await fetch("/api/submit", {
      method: "POST",
      body: formData,
    });
  };

  return (
    <ProtectedForm
      onSubmit={handleSubmit}
      preventDuplicates={true}
      submissionTimeout={5000}
    >
      <input name="title" required />
      <button type="submit">Submit</button>
    </ProtectedForm>
  );
}
```

## Configuration Options

### Server-Side Configuration

```typescript
interface DuplicatePreventionOptions {
  keyFields?: string[]; // Fields to check for duplicates
  timeWindow?: number; // Prevention window in milliseconds
  includeUserId?: boolean; // Include user ID in duplicate key
  customKeyGenerator?: (body: any) => string; // Custom key generation
}
```

### Client-Side Configuration

```typescript
interface UseFormSubmissionOptions {
  preventDuplicates?: boolean; // Enable/disable duplicate prevention
  timeout?: number; // Cooldown period in milliseconds
  onSubmissionStart?: () => void; // Callback when submission starts
  onSubmissionEnd?: () => void; // Callback when submission ends
  onDuplicateAttempt?: () => void; // Callback for duplicate attempts
}
```

## Time Windows by Operation Type

| Operation Type | Server Window | Client Cooldown | Reasoning                            |
| -------------- | ------------- | --------------- | ------------------------------------ |
| Adding Books   | 10 seconds    | 5 seconds       | Complex form with multiple fields    |
| Adding Users   | 15 seconds    | 5 seconds       | Critical operation, longer window    |
| Transactions   | 10 seconds    | 3 seconds       | Financial operations need protection |
| Quick Updates  | 5 seconds     | 2 seconds       | Simple field updates                 |
| Admin Actions  | 10 seconds    | 5 seconds       | Administrative operations            |

## Error Handling

### Server-Side Errors

```json
{
  "error": "Duplicate submission detected",
  "code": "DUPLICATE_SUBMISSION",
  "retryAfter": 8.5
}
```

### Client-Side Handling

```typescript
// The hook automatically handles duplicates
// Use onDuplicateAttempt callback for user feedback
const formSubmission = useFormSubmission({
  onDuplicateAttempt: () => {
    // Show user-friendly message
    showNotification("Please wait before submitting again", "warning");
  },
});
```

## Best Practices

### 1. Choose Appropriate Time Windows

- **Critical operations** (user creation, financial): 10-15 seconds
- **Regular forms** (adding content): 5-10 seconds
- **Quick updates** (status changes): 3-5 seconds

### 2. Provide User Feedback

- Always disable submit buttons during processing
- Show loading states and progress indicators
- Display clear messages for duplicate attempts

### 3. Handle Edge Cases

- Network timeouts
- Server errors during submission
- User navigation during submission

### 4. Test Scenarios

- Rapid double-clicks
- Form resubmission after browser back
- Multiple browser tabs
- Network interruptions

## Monitoring and Debugging

### Server-Side Logs

Duplicate prevention activities are logged:

```
[DUPLICATE_PREVENTION] Prevented duplicate submission: key=book-title-example, timeRemaining=5.2s
```

### Client-Side Debugging

Enable console logging:

```typescript
const formSubmission = useFormSubmission({
  onDuplicateAttempt: () => {
    console.log("Duplicate submission prevented on client");
  },
});
```

## Migration Guide

### Existing Forms

1. Wrap API route handlers with `withDuplicatePreventionByBody`
2. Update React components to use `useFormSubmission` hook
3. Replace regular buttons with `ProtectedButton` where appropriate
4. Test thoroughly in development

### New Forms

1. Use `ProtectedForm` component for automatic protection
2. Configure appropriate time windows based on operation type
3. Implement proper user feedback mechanisms

## Troubleshooting

### Common Issues

1. **Forms still allowing duplicates**

   - Check that API route has middleware wrapper
   - Verify client-side hook is properly implemented
   - Ensure time windows are appropriate

2. **Legitimate submissions blocked**

   - Reduce time windows
   - Check keyFields configuration
   - Verify user feedback mechanisms

3. **Performance impact**
   - Monitor cache size and cleanup
   - Adjust time windows based on usage patterns
   - Consider database indexing for duplicate checks

This system provides comprehensive protection against duplicate submissions while maintaining good user experience. The dual-layer approach (server + client) ensures data integrity even if one layer fails.
