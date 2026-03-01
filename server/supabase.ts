import { createClient } from '@supabase/supabase-js';

// Supabase client configuration
// This is optional and can be used for Supabase-specific features like Storage, Auth, and Realtime

let supabaseClient: ReturnType<typeof createClient> | null = null;

export function getSupabaseClient() {
  if (!supabaseClient && process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) {
    supabaseClient = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_ANON_KEY
    );
  }
  return supabaseClient;
}

// Example: Upload MRI file to Supabase Storage
export async function uploadMriToStorage(
  file: Buffer,
  fileName: string,
  patientId: string
): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) {
    console.warn('[Supabase] Client not configured, using local storage');
    return null;
  }

  try {
    const filePath = `${patientId}/${Date.now()}-${fileName}`;
    const { data, error } = await client.storage
      .from('mri-scans')
      .upload(filePath, file, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (error) {
      console.error('[Supabase Storage] Upload error:', error);
      return null;
    }

    // Get public URL
    const { data: urlData } = client.storage
      .from('mri-scans')
      .getPublicUrl(data.path);

    return urlData.publicUrl;
  } catch (error) {
    console.error('[Supabase Storage] Upload failed:', error);
    return null;
  }
}

// Example: Get real-time chat updates
export function subscribeToChatMessages(
  patientId: string,
  onNewMessage: (message: any) => void
) {
  const client = getSupabaseClient();
  if (!client) {
    console.warn('[Supabase] Client not configured, realtime disabled');
    return null;
  }

  return client
    .channel(`chat:${patientId}`)
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages',
        filter: `patient_id=eq.${patientId}`,
      },
      (payload) => {
        onNewMessage(payload.new);
      }
    )
    .subscribe();
}

export { supabaseClient };
