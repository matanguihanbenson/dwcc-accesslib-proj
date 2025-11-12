# Migration Instructions for Enhanced Book Cataloging

## Current Status

✅ **Completed:**
- Enhanced Prisma schema created
- New book form with 8 tabs created
- Book API service updated to handle new structure
- Prisma Client regenerated

⚠️ **Pending:**
- Database migration needs to be applied
- Browser needs hard refresh to see new form

## Issue
The migration system has a conflict with the shadow database. Here's how to fix it:

## Option 1: Manual SQL Execution (RECOMMENDED)

Since Prisma Migrate is having issues, run the SQL migration manually:

### Step 1: Open your MySQL client (phpMyAdmin, MySQL Workbench, or command line)

### Step 2: Connect to your `accesslib` database

### Step 3: Run this SQL:

```sql
-- Create new tables
CREATE TABLE IF NOT EXISTS `book_author` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `book_id` INT NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `dates` VARCHAR(100) DEFAULT NULL,
    `display_order` INT NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `book_author_book_id_idx` (`book_id`),
    CONSTRAINT `book_author_book_id_fkey` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `book_contributor` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `book_id` INT NOT NULL,
    `name` VARCHAR(200) NOT NULL,
    `role` VARCHAR(100) NOT NULL,
    `dates` VARCHAR(100) DEFAULT NULL,
    `display_order` INT NOT NULL DEFAULT 1,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `book_contributor_book_id_idx` (`book_id`),
    CONSTRAINT `book_contributor_book_id_fkey` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `alternate_title` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `book_id` INT NOT NULL,
    `title` VARCHAR(300) NOT NULL,
    `type` VARCHAR(50) NOT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `alternate_title_book_id_idx` (`book_id`),
    CONSTRAINT `alternate_title_book_id_fkey` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `book_link` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `book_id` INT NOT NULL,
    `url` TEXT NOT NULL,
    `description` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `book_link_book_id_idx` (`book_id`),
    CONSTRAINT `book_link_book_id_fkey` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `digital_content` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `book_id` INT NOT NULL,
    `title` VARCHAR(300) NOT NULL,
    `file_path` TEXT DEFAULT NULL,
    `file_type` VARCHAR(50) DEFAULT NULL,
    `file_size` INT DEFAULT NULL,
    `url` TEXT DEFAULT NULL,
    `description` TEXT DEFAULT NULL,
    `created_at` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    INDEX `digital_content_book_id_idx` (`book_id`),
    CONSTRAINT `digital_content_book_id_fkey` FOREIGN KEY (`book_id`) REFERENCES `book`(`book_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Add new columns to book table
ALTER TABLE `book` 
ADD COLUMN IF NOT EXISTS `subtitle` VARCHAR(300) DEFAULT NULL AFTER `title`,
ADD COLUMN IF NOT EXISTS `uniform_title` VARCHAR(300) DEFAULT NULL AFTER `subtitle`,
ADD COLUMN IF NOT EXISTS `varying_form` VARCHAR(300) DEFAULT NULL AFTER `uniform_title`,
ADD COLUMN IF NOT EXISTS `issn` VARCHAR(20) DEFAULT NULL AFTER `isbn`,
ADD COLUMN IF NOT EXISTS `lccn` VARCHAR(50) DEFAULT NULL AFTER `issn`,
ADD COLUMN IF NOT EXISTS `material_type` ENUM('BOOK', 'EBOOK', 'AUDIOBOOK', 'DVD', 'CD', 'PERIODICAL', 'MAGAZINE', 'JOURNAL', 'REFERENCE', 'THESIS', 'OTHER') NOT NULL DEFAULT 'BOOK' AFTER `lccn`,
ADD COLUMN IF NOT EXISTS `subtype` VARCHAR(50) DEFAULT NULL AFTER `material_type`,
ADD COLUMN IF NOT EXISTS `series_title` VARCHAR(300) DEFAULT NULL AFTER `subtype`,
ADD COLUMN IF NOT EXISTS `volume_number` VARCHAR(50) DEFAULT NULL AFTER `series_title`,
ADD COLUMN IF NOT EXISTS `interest_level` VARCHAR(50) DEFAULT NULL AFTER `volume_number`,
ADD COLUMN IF NOT EXISTS `lexile_code` VARCHAR(50) DEFAULT NULL AFTER `interest_level`,
ADD COLUMN IF NOT EXISTS `fountas_pinnell` VARCHAR(10) DEFAULT NULL AFTER `lexile_code`,
ADD COLUMN IF NOT EXISTS `publication_place` VARCHAR(200) DEFAULT NULL AFTER `publisher`,
ADD COLUMN IF NOT EXISTS `publication_date` VARCHAR(50) DEFAULT NULL AFTER `publication_place`,
ADD COLUMN IF NOT EXISTS `extent` VARCHAR(200) DEFAULT NULL AFTER `pages`,
ADD COLUMN IF NOT EXISTS `size` VARCHAR(50) DEFAULT NULL AFTER `extent`,
ADD COLUMN IF NOT EXISTS `other_details` TEXT DEFAULT NULL AFTER `size`,
ADD COLUMN IF NOT EXISTS `summary` TEXT DEFAULT NULL AFTER `description`,
ADD COLUMN IF NOT EXISTS `created_by` INT DEFAULT NULL AFTER `archived_at`,
ADD COLUMN IF NOT EXISTS `updated_by` INT DEFAULT NULL AFTER `created_by`;

-- Modify existing columns
ALTER TABLE `book` MODIFY COLUMN `title` VARCHAR(300) NOT NULL;
ALTER TABLE `book` MODIFY COLUMN `publisher` VARCHAR(200) DEFAULT NULL;
ALTER TABLE `book` MODIFY COLUMN `edition` VARCHAR(100) DEFAULT NULL;
ALTER TABLE `book` MODIFY COLUMN `location` VARCHAR(100) DEFAULT NULL;

-- Create indexes
CREATE INDEX IF NOT EXISTS `book_issn_idx` ON `book`(`issn`);
CREATE INDEX IF NOT EXISTS `book_lccn_idx` ON `book`(`lccn`);
CREATE INDEX IF NOT EXISTS `book_material_type_idx` ON `book`(`material_type`);

-- Migrate existing author data
INSERT IGNORE INTO `book_author` (`book_id`, `name`, `display_order`)
SELECT `book_id`, `book_author`, 1
FROM `book`
WHERE `book_author` IS NOT NULL AND `book_author` != '';
```

### Step 4: Verify the migration
Run this to check:
```sql
SHOW TABLES LIKE 'book_%';
SHOW COLUMNS FROM book;
```

You should see:
- `book_author`
- `book_contributor`
- `alternate_title`
- `book_link`
- `digital_content`

And new columns in the `book` table.

## Option 2: Use the Migration File

The full migration is already in:
`prisma/migrations/enhanced_book_cataloging_migration_mysql.sql`

You can run it directly in your MySQL client.

## After Migration

### 1. Restart Your Dev Server
```bash
# Stop the current server (Ctrl+C)
npm run dev
```

### 2. Hard Refresh Your Browser
- Chrome/Edge: `Ctrl + Shift + R` or `Ctrl + F5`
- Or clear cache and reload

### 3. Visit the Add Book Page
Go to: `http://localhost:3000/books/add`

You should now see **8 tabs**:
1. Title Info
2. Series/Notes
3. Authors
4. Publication
5. Physical
6. Added Entries
7. Resources
8. Subjects

## Troubleshooting

### If you still see the old form:
1. Clear browser cache completely
2. Try incognito/private mode
3. Check browser console for errors

### If you get API errors when saving:
The API has been updated to handle the new structure, but make sure:
1. Prisma Client was regenerated (already done)
2. Dev server restarted
3. Migration was applied to database

### To check if migration was applied:
```sql
DESCRIBE book_author;
DESCRIBE book;
```

## What's New

### New Tables:
- **book_author** - Multiple authors per book
- **book_contributor** - Illustrators, editors, etc.
- **alternate_title** - Varying forms, uniform titles
- **book_link** - Electronic resources
- **digital_content** - Digital files and media

### New Book Fields:
- subtitle, uniform_title, varying_form
- issn, lccn (standard numbers)
- material_type (Book, E-Book, DVD, etc.)
- series_title, volume_number
- interest_level, lexile_code, fountas_pinnell
- publication_place, publication_date
- extent, size, other_details
- summary

## Support

If you encounter any issues:
1. Check browser console
2. Check terminal for errors
3. Verify database tables exist
4. Check Prisma Client was regenerated

---

**Status**: Ready to use once migration is applied! 🎉


