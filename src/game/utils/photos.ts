/** Calls show(src) once the picture is loaded; the players of this demo have none */
export function whenPhoto(src: string, show: (picture: string) => void): () => void {
  const img = new Image();
  img.onload = () => show(src);
  img.src = src;
  return () => { img.onload = null; };
}
