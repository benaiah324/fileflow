const fs = require("fs/promises");
const path = require("path");
const { createReadStream } = require("fs");

function hasSupabaseConfig() {
  return Boolean(
    process.env.SUPABASE_URL &&
    process.env.SUPABASE_SERVICE_ROLE_KEY &&
    process.env.SUPABASE_BUCKET,
  );
}

async function uploadFileToStorage(file, userId) {
  if (!file || !file.path) {
    throw new Error("No file provided for storage upload.");
  }

  if (!hasSupabaseConfig()) {
    return {
      path: file.path,
      url: null,
    };
  }

  const { createClient } = require("@supabase/supabase-js");
  const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
  );

  const storagePath = `${userId}/${Date.now()}-${path.basename(file.path)}`;
  const fileBuffer = await fs.readFile(file.path);

  const { error } = await supabase.storage
    .from(process.env.SUPABASE_BUCKET)
    .upload(storagePath, fileBuffer, {
      contentType: file.mimetype,
      upsert: false,
    });

  if (error) {
    throw new Error(`Supabase upload failed: ${error.message}`);
  }

  const { data: publicUrlData } = supabase.storage
    .from(process.env.SUPABASE_BUCKET)
    .getPublicUrl(storagePath);

  await fs.unlink(file.path).catch(() => {});

  return {
    path: storagePath,
    url: publicUrlData?.publicUrl || null,
  };
}

module.exports = { uploadFileToStorage, hasSupabaseConfig };
