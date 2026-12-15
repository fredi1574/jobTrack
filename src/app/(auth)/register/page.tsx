import { RegisterForm } from "@/components/auth/RegisterForm";

function isInviteRequired(): boolean {
  const raw = process.env.INVITE_CODES?.trim() || "";
  return raw
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean).length > 0;
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const params = await searchParams;
  const inviteFromUrl = params.invite?.trim() || "";
  const inviteRequired = isInviteRequired() || inviteFromUrl.length > 0;

  return (
    <RegisterForm
      inviteRequired={inviteRequired}
      initialInviteCode={inviteFromUrl}
    />
  );
}
