import type { AppProps } from "next/app";
import "../app/shadcn.css";

export default function PreviewApp({ Component, pageProps }: AppProps) {
  return <Component {...pageProps} />;
}
