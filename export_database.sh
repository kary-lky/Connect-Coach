#!/bin/bash

# Database Export Script for Coaching Platform
# This script creates both SQL dump and CSV exports of your data

# Set timestamp for backup files
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
BACKUP_DIR="exports_${TIMESTAMP}"

echo "Creating database export directory: ${BACKUP_DIR}"
mkdir -p "${BACKUP_DIR}"

# Complete database dump (SQL format)
echo "Creating complete database backup..."
pg_dump "$DATABASE_URL" > "${BACKUP_DIR}/complete_database_backup.sql"

# Create CSV exports for individual tables
echo "Exporting individual tables to CSV..."

# Main data tables
psql "$DATABASE_URL" -c "\COPY users TO '${BACKUP_DIR}/users.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY coach_profiles TO '${BACKUP_DIR}/coach_profiles.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY appointments TO '${BACKUP_DIR}/appointments.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY time_slots TO '${BACKUP_DIR}/time_slots.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY chat_conversations TO '${BACKUP_DIR}/chat_conversations.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY chat_messages TO '${BACKUP_DIR}/chat_messages.csv' WITH CSV HEADER;"

# Financial data
psql "$DATABASE_URL" -c "\COPY user_credits TO '${BACKUP_DIR}/user_credits.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY credit_packages TO '${BACKUP_DIR}/credit_packages.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY credit_purchases TO '${BACKUP_DIR}/credit_purchases.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY credit_transactions TO '${BACKUP_DIR}/credit_transactions.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY coach_memberships TO '${BACKUP_DIR}/coach_memberships.csv' WITH CSV HEADER;"

# System tables
psql "$DATABASE_URL" -c "\COPY admin_settings TO '${BACKUP_DIR}/admin_settings.csv' WITH CSV HEADER;"
psql "$DATABASE_URL" -c "\COPY password_reset_tokens TO '${BACKUP_DIR}/password_reset_tokens.csv' WITH CSV HEADER;"

echo "Export completed!"
echo "Files created in: ${BACKUP_DIR}/"
ls -la "${BACKUP_DIR}/"

# Create summary report
echo "Creating export summary..."
cat > "${BACKUP_DIR}/export_summary.txt" << EOF
Database Export Summary
Generated: $(date)
Database: Coaching Platform

Files included:
- complete_database_backup.sql: Full PostgreSQL dump (can be restored with psql)
- Individual CSV files for each table

Table Records:
EOF

# Add record counts to summary
for table in users coach_profiles appointments time_slots chat_conversations chat_messages user_credits credit_packages credit_purchases credit_transactions coach_memberships admin_settings password_reset_tokens; do
    count=$(psql "$DATABASE_URL" -t -c "SELECT COUNT(*) FROM $table;")
    echo "- $table: $count records" >> "${BACKUP_DIR}/export_summary.txt"
done

echo "Export summary created: ${BACKUP_DIR}/export_summary.txt"
echo "Done!"