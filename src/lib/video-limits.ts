export const MAX_VIDEO_BYTES = 1024 * 1024 * 1024; // 1 GB
export const MAX_VIDEOS_PER_MATCH = 40;
/** Cada pedido sube una parte. Tiene que ser menor al client_max_body_size de nginx (10 MB). */
export const VIDEO_CHUNK_BYTES = 8 * 1024 * 1024;
