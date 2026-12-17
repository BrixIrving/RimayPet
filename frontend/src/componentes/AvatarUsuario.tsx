interface AvatarUsuarioProps {
  nombre: string;
  fotoUrl?: string | null;
  tamano?: "pequeno" | "normal" | "grande";
}

export function AvatarUsuario({ nombre, fotoUrl, tamano = "normal" }: AvatarUsuarioProps) {
  const inicial = nombre.trim().charAt(0).toLocaleUpperCase("es") || "R";
  return (
    <span className={`avatar avatar-${tamano}`} aria-label={`Foto de ${nombre}`}>
      {fotoUrl ? <img src={fotoUrl} alt="" /> : <span aria-hidden="true">{inicial}</span>}
    </span>
  );
}
