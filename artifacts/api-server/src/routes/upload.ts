/**
 * POST /api/upload — multipart image upload (admin or authenticated users)
 * Uses the existing Object Storage presigned-URL flow:
 *   1. Generate presigned PUT URL
 *   2. Stream the uploaded file to GCS
 *   3. Return the serving URL
 */
import { Router, type Request, type Response } from "express";
import { requireAuth } from "../middlewares/auth";
import { ObjectStorageService } from "../lib/objectStorage";
import multer from "multer";

const router = Router();
const objectStorageService = new ObjectStorageService();

// Store file in memory (files are small images, max 8 MB)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith("image/")) cb(null, true);
    else cb(new Error("Only image files are allowed"));
  },
});

// POST /api/upload
router.post("/", requireAuth, upload.single("file"), async (req: Request, res: Response) => {
  if (!req.file) {
    res.status(400).json({ error: "No file provided" });
    return;
  }

  try {
    const uploadURL = await objectStorageService.getObjectEntityUploadURL();
    const objectPath = objectStorageService.normalizeObjectEntityPath(uploadURL);

    // Upload file bytes directly to the presigned GCS URL
    const gcsRes = await fetch(uploadURL, {
      method: "PUT",
      headers: { "Content-Type": req.file.mimetype },
      body: req.file.buffer,
    });

    if (!gcsRes.ok) {
      throw new Error(`GCS upload failed: ${gcsRes.status}`);
    }

    // Return the serving URL (same base as api server, path via storage route)
    res.json({ url: `/api/storage${objectPath}`, objectPath });
  } catch (err: any) {
    console.error("Upload error:", err);
    res.status(500).json({ error: err.message ?? "Upload failed" });
  }
});

export default router;
