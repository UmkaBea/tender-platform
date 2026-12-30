import NextLink from "next/link";
import type { ComponentProps } from "react";

/** Без предзагрузки: на каждой странице десятки ссылок, и сервер зря собирал бы их все. */
export default function Link(props: ComponentProps<typeof NextLink>) {
  return <NextLink prefetch={false} {...props} />;
}
