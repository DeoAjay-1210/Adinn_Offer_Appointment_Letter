This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## HR Admin link (offer and appointment letters)

HR Admin opens the letter pages with a one-time code:

- `/adinn-offer-letter?source=admin&ref=<code>`
- `/adinn-appointment-letter?source=admin&ref=<code>`

What happens (code in `src/app/components/utils/hrAdminApi.ts`):

1. `ProtectedLetterPage` sends the code to the HR Admin API (`POST /onboarding/redeem`). A valid code opens the letter **without the Secret Code**. A used or expired code shows "Link not valid". `?source=admin` without a valid code is treated like a normal visit (Secret Code needed).
2. The letter is filled with the employee's details (name with Mr./Ms., address in 3 lines, designation, department, branch, reporting to, joining date, employment type, probation, salary type, CTC, basic %). For the appointment letter, the confirmation date is joining date + probation; Employee ID is left empty for HR to type. Every field can still be edited.
3. **Download PDF** downloads the PDF and also uploads it to HR Admin (`POST /documents`). "Saved to HR Admin" shows next to the buttons. The Home button is hidden in this mode.
4. After saving, the page goes back to the `return` link the app added (HR Admin, All Employees). Only http(s) links are used.

Settings: set `NEXT_PUBLIC_HR_API_URL` (for example `https://api.example.com/api`) in Vercel → Project → Settings → Environment Variables, then redeploy. The API must be https.

Without `?source=admin`, the site works exactly as before.
