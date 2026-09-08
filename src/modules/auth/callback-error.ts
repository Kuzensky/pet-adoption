export function callbackErrorMessage(error: unknown, recovery: boolean) {
  const message =
    error instanceof Error ? error.message : 'This verification link could not be used.';
  const code = typeof error === 'object' && error !== null && 'code' in error ? error.code : '';
  if (
    code === 'pkce_code_verifier_not_found' ||
    /code verifier|code_verifier|flow state|flow_state/i.test(message)
  ) {
    return recovery
      ? 'This reset link cannot be completed in this browser. Request a new password reset link here, then open the newest email in this same browser within an hour.'
      : 'This browser cannot finish signing you in from the email link. Your email may already be verified: try signing in with your email and password. If verification is still required, request a new email here and open the newest link in this same browser within an hour.';
  }
  if (/expired|invalid.*code|already.*used|otp_expired/i.test(`${code} ${message}`))
    return 'This link has expired or has already been used. Try signing in, or request a new email and use the newest link.';
  return message;
}
