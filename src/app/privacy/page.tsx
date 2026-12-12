import Link from "next/link";

const PrivacyPolicy = () => {
  return (
    <div className="min-h-dvh px-4 py-6 sm:px-6 sm:py-12 lg:px-8">
      <div className="bg-card border-border mx-auto max-w-3xl rounded-xl border p-5 shadow-md sm:p-8">
        <h1 className="mb-5 text-2xl font-bold text-gray-900 sm:mb-6 sm:text-3xl dark:text-white">
          Privacy Policy
        </h1>

        <div className="space-y-4 text-sm leading-relaxed text-gray-700 sm:text-base dark:text-gray-300">
          <p>
            This Privacy Policy explains how we collect, use, and protect your
            personal information when you use our job tracking application.
          </p>

          <h2 className="pt-3 text-xl font-semibold text-gray-800 sm:text-2xl dark:text-white">
            What data we collect
          </h2>
          <p>
            When you sign up for our service, we collect the following
            information from your Google account:
          </p>
          <ul className="list-disc space-y-1 pl-5 text-gray-700 dark:text-gray-300">
            <li>Your name</li>
            <li>Your email address</li>
            <li>Your profile picture</li>
          </ul>
          <p>
            We also request permission to access your Google Calendar to help
            you manage your job interview schedules.
          </p>

          <h2 className="pt-3 text-xl font-semibold text-gray-800 sm:text-2xl dark:text-white">
            How we use the data
          </h2>
          <p>
            We use the access to your Google Calendar solely for the purpose of
            creating, reading, and managing job interview events at your
            request. We do not access your calendar for any other purpose.
          </p>

          <h2 className="pt-3 text-xl font-semibold text-gray-800 sm:text-2xl dark:text-white">
            Data Sharing
          </h2>
          <p>
            We do not share your personal data or calendar information with any
            third parties. Your information is kept private and is only used to
            provide you with the intended functionalities of our application.
          </p>

          <h2 className="pt-3 text-xl font-semibold text-gray-800 sm:text-2xl dark:text-white">
            Contact Information
          </h2>
          <p>
            If you have any questions or concerns about our Privacy Policy or
            how we handle your data, please contact us at:
          </p>
          <p>
            <Link
              href="mailto:fredi1574@gmail.com"
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-blue-600 hover:underline dark:text-blue-400"
            >
              Fredi1574@gmail.com
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default PrivacyPolicy;
