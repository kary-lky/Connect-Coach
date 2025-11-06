
# Coaching Platform Setup Guide

This guide will help you set up the coaching platform locally using Visual Studio Code or any other IDE.

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (version 20 or higher)
- **npm** (comes with Node.js)
- **PostgreSQL** (version 16 or higher)
- **Git** (for cloning the repository)

## Project Structure Overview

This is a full-stack application with:
- **Frontend**: React + TypeScript + Vite
- **Backend**: Express.js + TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **Authentication**: Passport.js with sessions
- **UI**: Tailwind CSS + Radix UI components

## Step 1: Clone and Install Dependencies

```bash
# Clone the repository
git clone <your-repository-url>
cd coaching-platform

# Install all dependencies
npm install
```

## Step 2: Database Setup

### Option A: Local PostgreSQL Installation

1. Install PostgreSQL on your system
2. Create a new database:
```sql
CREATE DATABASE coaching_platform;
CREATE USER coaching_user WITH PASSWORD 'your_secure_password';
GRANT ALL PRIVILEGES ON DATABASE coaching_platform TO coaching_user;
```

### Option B: Use a Cloud Database (Recommended)

- **Neon**: https://neon.tech (PostgreSQL-compatible, free tier available)
- **Supabase**: https://supabase.com (PostgreSQL with additional features)
- **Railway**: https://railway.app (Simple deployment and database hosting)

## Step 3: Environment Configuration

Create a `.env` file in the root directory:

```env
# Database Configuration
DATABASE_URL=postgresql://username:password@localhost:5432/coaching_platform

# Session Security
SESSION_SECRET=your-super-secure-session-secret-minimum-32-characters

# Application Configuration
NODE_ENV=development
PORT=5000

# Optional: Email Service (SendGrid)
SENDGRID_API_KEY=your-sendgrid-api-key
FROM_EMAIL=noreply@yourapp.com

# Optional: Payment Processing (Stripe)
STRIPE_SECRET_KEY=sk_test_your_stripe_secret_key
STRIPE_PUBLISHABLE_KEY=pk_test_your_stripe_publishable_key
```

## Step 4: Database Schema Setup

Run the database migrations to set up all tables:

```bash
# Push the schema to your database
npm run db:push
```

This will create all necessary tables including:
- Users and authentication
- Coach profiles and verification
- Appointments and scheduling
- Chat system
- Credit system
- Admin settings

## Step 5: Development Server

Start the development server:

```bash
# Start both backend and frontend in development mode
npm run dev
```

This will:
- Start the Express.js backend on port 5000
- Start the Vite development server for the frontend
- Enable hot reload for both frontend and backend
- Set up WebSocket connections for real-time chat

## Step 6: Access the Application

Open your browser and navigate to:
- **Main Application**: http://localhost:5000
- **Frontend Dev Server**: http://localhost:5173 (Vite default, proxied through backend)

## Step 7: Create Admin Account

The application will automatically create default settings on first run. To create an admin account:

1. Register a new account through the web interface
2. In your database, update the user's role to 'admin':

```sql
UPDATE users SET role = 'admin' WHERE email = 'your-admin-email@example.com';
```

## Project Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run build:frontend` - Build only frontend
- `npm start` - Start production server
- `npm run check` - TypeScript type checking
- `npm run db:push` - Push database schema changes

## Production Build

To build for production:

```bash
# Build both frontend and backend
npm run build

# Start production server
npm start
```

The production build will:
- Create optimized frontend assets in `dist/public`
- Bundle the backend into `dist/index.js`
- Serve static files and API from a single server

## Key Features

### Authentication System
- Email/password registration and login
- Role-based access (Student, Coach, Admin)
- Session-based authentication with persistent sessions
- Password reset functionality

### Coach Verification
- Multi-step verification process
- Document upload and review system
- Admin approval workflow
- Membership fee payment integration

### Scheduling System
- Coaches can set availability time slots
- Students can book available appointments
- Automatic credit deduction system
- Email notifications for bookings

### Real-time Chat
- WebSocket-based messaging
- Coach-student private conversations
- Message history persistence
- Online status indicators

### Credit System
- Flexible credit packages
- Automatic payment processing
- Credit transaction history
- Admin credit management

### Admin Dashboard
- User management and verification
- System analytics and reporting
- Credit package configuration
- Platform fee settings

## Database Schema

The application uses the following main entities:

- **Users**: Authentication and basic profile info
- **Coach Profiles**: Extended coach information and specializations
- **Time Slots**: Coach availability scheduling
- **Appointments**: Booking records between students and coaches
- **Chat Messages**: Real-time messaging system
- **Credit Transactions**: Payment and credit usage tracking
- **Admin Settings**: Platform configuration

## Troubleshooting

### Common Issues

1. **Database Connection Error**
   - Verify your DATABASE_URL is correct
   - Ensure PostgreSQL is running
   - Check firewall settings

2. **Port Already in Use**
   - Change the PORT in your .env file
   - Kill any processes using port 5000: `lsof -ti:5000 | xargs kill`

3. **Build Errors**
   - Clear node_modules: `rm -rf node_modules && npm install`
   - Check Node.js version: `node --version`

4. **TypeScript Errors**
   - Run type checking: `npm run check`
   - Ensure all dependencies are installed

### Development Tips

1. **Hot Reload**: Both frontend and backend support hot reload in development
2. **Database Changes**: Use `npm run db:push` after modifying the schema
3. **Environment Variables**: Restart the server after changing .env files
4. **Debugging**: Use browser dev tools and VS Code debugger
5. **API Testing**: Use tools like Postman or Thunder Client for API testing

## Architecture Notes

- **Monorepo Structure**: Frontend (`client/`) and backend (`server/`) in single repository
- **Shared Types**: Common TypeScript types in `shared/` directory
- **Build System**: Vite for frontend, ESBuild for backend bundling
- **Database ORM**: Drizzle for type-safe database operations
- **UI Components**: Radix UI primitives with custom styling

## Next Steps

1. Customize the platform branding and styling
2. Configure email service for notifications
3. Set up payment processing with Stripe
4. Add additional coach specializations
5. Implement advanced scheduling features
6. Set up monitoring and analytics

## Support

For development questions or issues:
1. Check the console logs for error messages
2. Verify all environment variables are set
3. Ensure database connection is working
4. Check that all required dependencies are installed

The application is designed to be production-ready with proper error handling, security measures, and scalability considerations.
