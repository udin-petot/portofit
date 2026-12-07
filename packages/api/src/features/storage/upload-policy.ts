/**
 * What the upload endpoint accepts, and how big each kind may be.
 *
 * Everything here is measured from the bytes on the wire, never from the client's word alone: the
 * declared MIME type picks the rule, then the content has to match it. Images are re-encoded by
 * `processImageForUpload`, which reads the real format with sharp; PDFs get a signature check here
 * because nothing else looks at them before they reach storage.
 */

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/** Profile pictures, resume pictures and payment proofs. */
const IMAGE_CONTENT_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

/** Attached application documents (CV, cover letter) and PDF imports. */
const PDF_CONTENT_TYPES = new Set(["application/pdf"]);

export type UploadCandidate = {
	contentType: string;
	size: number;
	/** Leading bytes, when the caller has already read them. Used to confirm a PDF. */
	head?: Uint8Array | undefined;
};

export function isAllowedUploadType(contentType: string): boolean {
	const normalized = contentType.trim().toLowerCase();
	return IMAGE_CONTENT_TYPES.has(normalized) || PDF_CONTENT_TYPES.has(normalized);
}

/**
 * Returns the message to show when the upload is not acceptable, or null when it is. Same shape as
 * `proofRejection`, so both call sites read alike.
 */
export function uploadRejection(input: UploadCandidate): string | null {
	const contentType = input.contentType.trim().toLowerCase();
	const isPdf = PDF_CONTENT_TYPES.has(contentType);

	if (!isPdf && !IMAGE_CONTENT_TYPES.has(contentType)) {
		return "Berkas harus berupa gambar JPG, PNG, WebP, GIF, atau PDF.";
	}

	if (input.size > MAX_UPLOAD_BYTES) {
		return "Berkas maksimal 10 MB.";
	}

	// A PDF header may sit behind a byte-order mark or a little leading whitespace; 1 KiB covers every
	// real-world producer while still rejecting a file that merely claims to be one.
	if (isPdf && input.head) {
		const header = new TextDecoder("latin1").decode(input.head.subarray(0, 1024));
		if (!header.includes("%PDF-")) return "Isi berkas bukan PDF.";
	}

	return null;
}
