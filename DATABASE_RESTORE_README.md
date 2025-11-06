
# Database Restore Guide

This guide explains how to restore your coaching platform database backup to a new database system.

## What You Have

Your database export from `exports_20250730_160016/` contains:

- **Complete SQL Backup**: `complete_database_backup.sql` (2.0MB)
- **Individual CSV Files**: For each table with data
- **Export Summary**: Record counts and metadata

## Restoration Methods

### Method 1: Complete Database Restore (Recommended)

This restores the entire database with all tables, data, indexes, and constraints.

#### Prerequisites
- PostgreSQL database server
- Database connection details (URL, host, username, password)
- `psql` command-line tool installed

#### Steps

1. **Create a new empty database:**
```bash
# Connect to PostgreSQL server
psql -h your_host -U your_username -d postgres

# Create new database
CREATE DATABASE coaching_platform_restored;
\q
```

2. **Restore from SQL backup:**
```bash
# Restore complete backup
psql -h your_host -U your_username -d coaching_platform_restored < exports_20250730_160016/complete_database_backup.sql
```

3. **Verify restoration:**
```bash
# Connect to restored database
psql -h your_host -U your_username -d coaching_platform_restored

# Check tables exist
\dt

# Verify record counts
SELECT 'users' as table_name, COUNT(*) FROM users
UNION ALL
SELECT 'coach_profiles', COUNT(*) FROM coach_profiles
UNION ALL
SELECT 'appointments', COUNT(*) FROM appointments;
```

### Method 2: Selective Table Restore

Restore only specific tables using CSV files.

#### Steps

1. **Create empty database and tables:**
```bash
# You'll need to recreate the table structure first
# Use your existing schema or extract table definitions from the SQL backup
```

2. **Import specific CSV files:**
```bash
# Import users table
psql -h your_host -U your_username -d your_database -c "\COPY users FROM 'exports_20250730_160016/users.csv' WITH CSV HEADER;"

# Import coach profiles
psql -h your_host -U your_username -d your_database -c "\COPY coach_profiles FROM 'exports_20250730_160016/coach_profiles.csv' WITH CSV HEADER;"

# Import appointments
psql -h your_host -U your_username -d your_database -c "\COPY appointments FROM 'exports_20250730_160016/appointments.csv' WITH CSV HEADER;"
```

### Method 3: Replit Database Restore

To restore on a new Replit project:

#### Steps

1. **Create new Replit project with PostgreSQL**
2. **Upload backup file to your Replit**
3. **Run restore command:**
```bash
# In Replit shell
psql $DATABASE_URL < exports_20250730_160016/complete_database_backup.sql
```

4. **Verify with your application:**
```bash
# Start your application
npm run dev
```

## Data Verification

After restoration, verify your data:

### Expected Record Counts
```
- users: 24 records
- coach_profiles: 4 records  
- appointments: 12 records
- time_slots: 15 records
- chat_conversations: 2 records
- chat_messages: 4 records
- user_credits: 5 records
- credit_packages: 4 records
- coach_memberships: 1 record
- admin_settings: 4 records
- password_reset_tokens: 6 records
```

### Verification Queries
```sql
-- Check all table counts
SELECT 
  schemaname,
  tablename,
  n_tup_ins as "rows"
FROM pg_stat_user_tables 
ORDER BY tablename;

-- Test key relationships
SELECT u.username, cp.name as coach_name 
FROM users u 
JOIN coach_profiles cp ON u.id = cp.user_id 
LIMIT 5;

-- Verify appointments
SELECT a.id, u.username, cp.name as coach_name, a.date, a.start_time
FROM appointments a
JOIN users u ON a.student_id = u.id
JOIN coach_profiles cp ON a.coach_id = cp.id
LIMIT 5;
```

## Troubleshooting

### Common Issues

**1. Permission Denied**
```bash
# Ensure database user has proper permissions
GRANT ALL PRIVILEGES ON DATABASE your_database TO your_username;
```

**2. Table Already Exists**
```bash
# Drop existing database and recreate
DROP DATABASE IF EXISTS your_database;
CREATE DATABASE your_database;
```

**3. Connection Issues**
```bash
# Test connection first
psql -h your_host -U your_username -d postgres -c "SELECT version();"
```

**4. Large File Issues**
```bash
# For very large backups, use pg_restore instead
pg_dump --format=custom your_original_db > backup.dump
pg_restore -d your_new_db backup.dump
```

## Security Notes

- **Passwords**: The backup contains hashed passwords, not plain text
- **Sensitive Data**: Review data before restoring to production
- **Access Control**: Set up proper user permissions after restore
- **SSL**: Use encrypted connections for production databases

## Next Steps After Restore

1. **Update Database Connection**: Update your application's `DATABASE_URL`
2. **Test Authentication**: Verify user login works
3. **Check Features**: Test booking, chat, payments
4. **Set Up Backups**: Schedule regular backups of the new database
5. **Monitor Performance**: Check query performance and optimize if needed

## Environment Variables

Update your application's environment variables:

```bash
# New database connection
DATABASE_URL=postgresql://username:password@host:port/coaching_platform_restored

# Test the connection
echo $DATABASE_URL
psql $DATABASE_URL -c "SELECT COUNT(*) FROM users;"
```

## Backup Schedule

After successful restore, set up regular backups:

```bash
# Daily backup script
#!/bin/bash
DATE=$(date +%Y%m%d_%H%M%S)
pg_dump $DATABASE_URL > "backup_${DATE}.sql"

# Keep only last 7 days of backups
find . -name "backup_*.sql" -mtime +7 -delete
```

Your database is now successfully restored and ready for use!
