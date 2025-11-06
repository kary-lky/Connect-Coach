# Database Export Guide

## What Was Created

I've successfully exported your coaching platform database data in multiple formats:

### 1. Complete Database Backup
**File:** `database_backup_20250730_140857.sql` (2.0MB)
- Complete PostgreSQL dump with all tables, data, and structure
- Can be restored using: `psql database_url < database_backup_20250730_140857.sql`

### 2. Individual CSV Files
**Directory:** `data_exports/`
Contains CSV files for your main data tables:

- `users.csv` - All user accounts (24 records)
- `coach_profiles.csv` - Coach information and verification data (4 records)  
- `appointments.csv` - Booking and session data (1 record)
- `time_slots.csv` - Available coaching slots (8 records)
- `chat_messages.csv` - Message history (4 records)
- `credit_transactions.csv` - Payment transactions (0 records)

### 3. Automated Export Script
**File:** `export_database.sh`
- Run this script anytime to create fresh exports
- Creates timestamped backup directories
- Includes data summary reports

## Your Database Tables

Your coaching platform contains these data tables:

**User Management:**
- users (24 records) - User accounts and authentication
- password_reset_tokens - Password recovery tokens
- admin_settings - Platform configuration

**Coach System:**
- coach_profiles (4 records) - Coach information and verification
- coach_memberships - Subscription plans
- time_slots (8 records) - Available coaching times

**Booking System:**
- appointments (1 record) - Scheduled sessions
- chat_conversations - Communication threads  
- chat_messages (4 records) - Chat history

**Payment System:**
- user_credits - Credit balances
- credit_packages - Available credit tiers
- credit_purchases - Credit purchase history
- credit_transactions - Transaction records

## How to Use These Exports

### Option 1: Restore Complete Database
```bash
# Restore everything to a new database
psql new_database_url < database_backup_20250730_140857.sql
```

### Option 2: Import Individual Tables
```bash
# Import specific CSV files
psql database_url -c "\COPY users FROM 'data_exports/users.csv' WITH CSV HEADER;"
```

### Option 3: View Data in Spreadsheet
- Open any CSV file in Excel, Google Sheets, or Numbers
- Perfect for data analysis and reporting

### Option 4: Create New Export
```bash  
# Run the automated script
./export_database.sh
```

## Data Security Notes
- The SQL dump contains all data including passwords (hashed)
- CSV files contain the same data in readable format
- Store exports securely and delete when no longer needed
- Consider encrypting sensitive backup files

## Next Steps
1. Download the files you need from this Replit
2. Store backups in a secure location  
3. Test restoration on a development database if needed
4. Set up regular backup schedule using the export script

Your data is now safely exported and ready for backup, migration, or analysis purposes.