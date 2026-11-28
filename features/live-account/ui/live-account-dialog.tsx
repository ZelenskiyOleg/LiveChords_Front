"use client";

import { Dialog } from "../../../shared/ui/dialog";
import { Button } from "../../../shared/ui/button";
import { SignInContent } from "./sign-in-content";
import { useState } from "react";

export function LiveAccountDialog() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button className="secondary-button" type="button" onClick={() => setOpen(true)}>Войти</Button>
      <Dialog open={open} onOpenChange={setOpen}><SignInContent /></Dialog>
    </>
  );
}
