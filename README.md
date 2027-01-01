# Pathe Tools

**Pathe Tools** is a suite of utilities designed to simplify, automate and expedite certain parts of the daily operations in Dutch Pathé cinemas.

## Features

- Generate show schedule hand-outs for cinema workers
- Generate and automatically play show start/end announcements for cinema workers
- Control physical signage in the cinema for visitors
- Some more tools for expediting various processes

## Usage

A live demo can be found at https://qkeleq10.github.io/Pathe-Tools. For testing purposes, upload a file from RosettaBridge such as [this one](https://1drv.ms/u/c/703398955c3ef70c/EQz3PlyVmDMggHAAygEAAAABKnVDcmVGCHbutEzuJ_Nk7Q?e=nINHVR).

## Supabase accounts

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in the local environment and deployment environment. The account menu supports email/password and email OTP sign-in for accounts provisioned by an administrator; it does not create accounts. Configure Supabase Auth's site URL and allowed redirect URLs for the deployed app so email sign-in and password-reset links return to it.

The public `profiles` table must allow each authenticated user to read their own row, keyed by `profiles.id = auth.uid()`. The profile's `theanything_id` is used for the TheAnyThing connection; users do not configure it locally. Authenticated users also need `film_info` insert and update access, and `film_info.cpl` must be unique for saves to upsert correctly. Keep these permissions enforced with Supabase grants and row-level security policies.

## Voice imports

The announcer now ships with one built-in voice (`Quinten`) plus the chime sound.

Additional voices can be imported in the announcer settings by providing a metadata JSON URL.

The JSON must contain `file` and `sprite` fields compatible with the `Voice` format; relative audio file paths are resolved relative to the JSON URL.
