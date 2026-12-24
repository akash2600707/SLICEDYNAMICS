import { createClient } from '@supabase/supabase-js'
import { authConfig } from './supabase/config'

export async function privateModels() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('Storage unavailable')
  const storage = createClient(authConfig().url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  }).storage
  const name = 'print-models'
  const { data } = await storage.getBucket(name)
  if (!data || data.public !== false || !data.file_size_limit || Number(data.file_size_limit) > 104857600)
    throw new Error('Private bucket required')
  return storage.from(name)
}

export async function verifyUpload(owner: string, token: string, fileName: string) {
  const storage = await privateModels()
  const fileType = fileName.split('.').pop()!.toLowerCase()
  const key = token + '.' + fileType
  const { data } = await storage.list(owner, { search: key })
  const fileSize = data?.find(f => f.name === key)?.metadata?.size
  if (typeof fileSize !== 'number' || !Number.isSafeInteger(fileSize) || fileSize <= 0 || fileSize > 104857600)
    throw new Error('Invalid upload')
  return { fileName, fileType, fileSize, uploadedBy: owner, storagePath: owner + '/' + key }
}
