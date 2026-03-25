# Football Field Booking App

## Overview

A complete mobile application for football field booking built on a pnpm workspace monorepo using TypeScript.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Mobile**: React Native + Expo + Expo Router
- **Auth**: JWT (Google OAuth + Demo mode)
- **Notifications**: Expo Push Notifications

## Structure

```text
artifacts-monorepo/
├── artifacts/
│   ├── api-server/         # Express API server (port 8080)
│   └── mobile/             # React Native Expo app (port 18115)
├── lib/
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
└── pnpm-workspace.yaml
```

## Database Tables

- `users` - Registered users (Google OAuth)
- `admins` - Admin accounts
- `fields` - Football fields with location, pricing, availability
- `bookings` - Reservations with status tracking
- `penalties` - No-show penalties
- `notifications` - Push notification log

## Booking Statuses
- `pending` → confirmed → completed
- `pending` → no_show (if not confirmed 15 min before)
- `pending`/`confirmed` → cancelled

## Test Accounts

### Admin
- Username: `admin`
- Password: `admin123`
- Login: `POST /api/admin/login`

### User
- Use "Continue with Demo Account" button in the app
- Or set up Google OAuth with `EXPO_PUBLIC_GOOGLE_CLIENT_ID`

## Environment Variables

- `DATABASE_URL` - PostgreSQL connection (auto-provisioned)
- `JWT_SECRET` - JWT signing secret (has default for dev)
- `EXPO_PUBLIC_DOMAIN` - App domain (auto-set)
- `EXPO_PUBLIC_GOOGLE_CLIENT_ID` - Google OAuth Client ID (optional, demo mode available)

## Key Features

1. **Browse & Filter Fields** - Location, price range filtering
2. **Field Details** - Images, description, time slot availability
3. **Booking System** - Select date/time/duration, conflict prevention
4. **Confirmation Flow** - Must confirm within 15 min of start time
5. **No-Show Penalties** - Auto-charged, must pay to book again
6. **Google Maps** - Deep link to field location
7. **Push Notifications** - 1hr and 15min reminders
8. **Admin Panel** - Manage fields, view bookings and penalties

## Running

- API: `pnpm --filter @workspace/api-server run dev`
- Mobile: `pnpm --filter @workspace/mobile run dev`
- DB push: `pnpm --filter @workspace/db run push-force`
- Codegen: `pnpm --filter @workspace/api-spec run codegen`
