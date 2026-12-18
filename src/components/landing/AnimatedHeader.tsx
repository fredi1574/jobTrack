export default function AnimatedHeader() {
  return (
    <>
      <h1 className="animate-fade-up text-3xl font-extrabold tracking-tight text-balance text-gray-900 sm:text-5xl lg:text-7xl dark:text-white">
        Your Journey to Success Starts Here
        <span className="mt-1 block text-blue-700 dark:text-blue-400">
          Job Application Tracker
        </span>
      </h1>
      <p
        style={{ animationDelay: "150ms" }}
        className="animate-fade-up mx-auto mt-4 max-w-3xl text-base leading-relaxed text-pretty text-gray-700 sm:mt-6 sm:text-xl dark:text-gray-300"
      >
        Effortlessly manage your job applications, track your progress, and land
        your dream job with an intuitive platform.
      </p>
    </>
  );
}
