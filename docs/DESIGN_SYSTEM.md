# DWCC AccessLib Design System

A comprehensive, cohesive, and compact design system for consistent UI/UX across the DWCC AccessLib application.

## 🎨 Overview

This design system provides a unified approach to design and development, ensuring consistency, accessibility, and maintainability across the entire application.

## 🏗️ Architecture

### Core Components
- **Design Tokens** (`lib/design-system.ts`) - Color palette, typography, spacing, and more
- **UI Components** (`components/ui/`) - Reusable, composable components
- **Layout Components** (`components/layout/`) - Page layouts and structure
- **Global Styles** (`app/globals.css`) - Base styles and utilities

## 🎯 Design Principles

1. **Consistency** - Unified visual language across all interfaces
2. **Accessibility** - WCAG 2.1 AA compliant components
3. **Scalability** - Modular system that grows with the application
4. **Performance** - Optimized for fast loading and smooth interactions
5. **Developer Experience** - Easy to use and maintain

## 🎨 Color System

### Primary Colors
```css
primary-50:  #eff6ff    /* Lightest blue */
primary-500: #3b82f6    /* Main brand blue */
primary-600: #2563eb    /* Primary actions */
primary-700: #1d4ed8    /* Hover states */
```

### Semantic Colors
```css
success-500: #22c55e    /* Success states */
warning-500: #f59e0b    /* Warning states */
error-500:   #ef4444    /* Error states */
```

### Usage Examples
```tsx
// Using color tokens in components
<Button variant="primary">Primary Action</Button>
<Badge variant="success">Active</Badge>
<Text color="error">Error message</Text>
```

## 📝 Typography

### Font Stack
- **Primary**: Inter (fallback: system-ui, sans-serif)
- **Monospace**: JetBrains Mono (fallback: Consolas, monospace)

### Type Scale
```tsx
<Heading variant="h1" size="3xl">Page Title</Heading>
<Heading variant="h2" size="2xl">Section Title</Heading>
<Text variant="body">Regular text content</Text>
<Text variant="caption" color="muted">Helper text</Text>
```

## 🧱 Components

### Button
```tsx
// Variants
<Button variant="primary">Primary</Button>
<Button variant="secondary">Secondary</Button>
<Button variant="outline">Outline</Button>
<Button variant="ghost">Ghost</Button>
<Button variant="success">Success</Button>
<Button variant="warning">Warning</Button>
<Button variant="error">Error</Button>

// Sizes
<Button size="xs">Extra Small</Button>
<Button size="sm">Small</Button>
<Button size="md">Medium (default)</Button>
<Button size="lg">Large</Button>
<Button size="xl">Extra Large</Button>

// States
<Button loading>Loading...</Button>
<Button disabled>Disabled</Button>
```

### Input
```tsx
<Input
  label="Username"
  placeholder="Enter username"
  icon={<UserIcon />}
  error="Username is required"
  variant="error"
  inputSize="md"
/>
```

### Card
```tsx
<Card variant="elevated" padding="md">
  <CardHeader>
    <CardTitle>Card Title</CardTitle>
    <CardDescription>Card description text</CardDescription>
  </CardHeader>
  <CardContent>
    Content goes here
  </CardContent>
  <CardFooter>
    <Button>Action</Button>
  </CardFooter>
</Card>
```

### Badge
```tsx
// Status badges
<Badge variant="active">Active</Badge>
<Badge variant="inactive">Inactive</Badge>
<Badge variant="overdue">Overdue</Badge>
<Badge variant="available">Available</Badge>

// Semantic badges
<Badge variant="success">Success</Badge>
<Badge variant="warning">Warning</Badge>
<Badge variant="error">Error</Badge>
```

### Typography
```tsx
<Heading variant="h1" color="primary">Main Title</Heading>
<Text variant="body" color="secondary">Body text</Text>
<Link variant="primary" href="/path">Link text</Link>
```

## 📐 Layout System

### Page Layout
```tsx
<PageLayout maxWidth="7xl" padding="md" background="gray">
  <PageHeader 
    title="Page Title"
    description="Page description"
  >
    <Button>Action</Button>
  </PageHeader>
  
  <PageSection 
    title="Section Title"
    headerActions={<Button>Add New</Button>}
  >
    <Card>Content</Card>
  </PageSection>
</PageLayout>
```

### Responsive Grid
```css
/* Responsive grid patterns */
.grid-responsive     /* 1 col → 2 col → 3 col */
.grid-dashboard      /* 1 col → 2 col → 4 col */
```

## 🎭 Animation System

### Transitions
```css
.transition-fast     /* 150ms */
.transition-normal   /* 200ms */
.transition-slow     /* 300ms */
```

### Animations
```css
.animate-fadeIn      /* Fade in with slide up */
.animate-slideIn     /* Slide in from left */
.card-hover          /* Subtle lift on hover */
```

## 🎯 Status Indicators

### User Status
- `active` - Green (user is active)
- `inactive` - Red (user is inactive)
- `archived` - Gray (user is archived)

### Book Status
- `available` - Green (book is available)
- `borrowed` - Blue (book is borrowed)
- `overdue` - Red (book is overdue)
- `damaged` - Yellow (book is damaged)

### Locker Status
- `available` - Green (locker is available)
- `occupied` - Blue (locker is occupied)
- `maintenance` - Yellow (locker needs maintenance)

## 🔧 Utility Classes

### Form Utilities
```css
.form-group          /* Consistent form field spacing */
.form-label          /* Standardized labels */
.form-input          /* Input field styling */
.form-error          /* Error message styling */
```

### Status Utilities
```css
.status-badge        /* Base badge styling */
.status-active       /* Active status */
.status-available    /* Available status */
.status-overdue      /* Overdue status */
/* ... and more */
```

## 📱 Responsive Design

### Breakpoints
```css
sm:   640px   /* Small screens */
md:   768px   /* Medium screens */
lg:   1024px  /* Large screens */
xl:   1280px  /* Extra large screens */
2xl:  1536px  /* 2X large screens */
```

### Mobile-First Approach
All components are designed mobile-first with progressive enhancement for larger screens.

## ♿ Accessibility

### Focus Management
- Visible focus indicators on all interactive elements
- Logical tab order
- Keyboard navigation support

### Color Contrast
- Minimum 4.5:1 contrast ratio for normal text
- Minimum 3:1 contrast ratio for large text
- Alternative indicators beyond color

### Screen Readers
- Semantic HTML structure
- Proper ARIA labels and descriptions
- Meaningful alt text for images

## 🚀 Performance

### Optimizations
- CSS-in-JS avoided for better performance
- Minimal runtime overhead
- Tree-shakeable component exports
- Optimized asset loading

### Bundle Size
- Modular imports to reduce bundle size
- No unnecessary dependencies
- Efficient Tailwind CSS purging

## 📋 Usage Guidelines

### Do's ✅
- Use design tokens for colors, spacing, and typography
- Leverage existing components before creating new ones
- Follow the established patterns and conventions
- Maintain consistent spacing and alignment
- Use semantic HTML elements

### Don'ts ❌
- Hardcode colors, fonts, or spacing values
- Create one-off custom components without design system approval
- Override component styles with arbitrary CSS
- Use non-semantic HTML when semantic alternatives exist
- Ignore accessibility requirements

## 🔄 Migration Guide

### From Old System
1. Replace hardcoded colors with design tokens
2. Update button classes to use new Button component
3. Migrate form fields to new Input component
4. Replace custom cards with Card component
5. Update typography to use Heading and Text components

### Example Migration
```tsx
// Old
<div className="bg-blue-600 text-white px-4 py-2 rounded">
  Button
</div>

// New
<Button variant="primary" size="md">
  Button
</Button>
```

## 🛠️ Development

### Adding New Components
1. Follow existing component patterns
2. Use design tokens from `lib/design-system.ts`
3. Include proper TypeScript types
4. Add to component exports in `components/ui/index.ts`
5. Document usage in this guide

### Custom Styling
When custom styling is needed:
1. First check if existing utilities can be combined
2. Consider if a new utility class would benefit the system
3. Use CSS custom properties for dynamic values
4. Maintain design system consistency

## 📚 Resources

- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [WCAG 2.1 Guidelines](https://www.w3.org/WAI/WCAG21/quickref/)
- [Design System Checklist](https://designsystemchecklist.com/)

---

*This design system is a living document that evolves with the application. Contributions and improvements are welcome!*
