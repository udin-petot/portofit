type AuthErrorLike = {
	code?: string | undefined;
	message?: string | undefined;
};

/**
 * Better Auth menjawab login akun yang belum terverifikasi dengan kode EMAIL_NOT_VERIFIED.
 * Pesannya dipakai sebagai cadangan bila kode tidak sampai ke klien.
 */
export function isUnverifiedError(error: AuthErrorLike | null | undefined): boolean {
	if (!error) return false;
	if (error.code === "EMAIL_NOT_VERIFIED") return true;
	return /email.*not verified|not verified.*email/i.test(error.message ?? "");
}
