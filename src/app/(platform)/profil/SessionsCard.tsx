"use client";

import { useState } from "react";
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { Modal } from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import { authClient, authErrorMessage } from "@/lib/auth-client";

export function SessionsCard() {
  const toast = useToast();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(false);

  async function revokeOthers() {
    if (pending) return;
    setPending(true);
    const { error } = await authClient.revokeOtherSessions();
    setPending(false);
    setConfirmOpen(false);
    if (error) toast.error("Action impossible", authErrorMessage(error));
    else toast.success("Autres appareils déconnectés");
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Appareils connectés</CardTitle>
        <CardDescription>Un doute sur un appareil ? Déconnecte toutes les autres sessions.</CardDescription>
      </CardHeader>
      <CardContent>
        <Button variant="danger" onClick={() => setConfirmOpen(true)}>
          Déconnecter les autres appareils
        </Button>
      </CardContent>
      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Déconnecter les autres appareils ?"
        description="Tu resteras connecté ici. Les autres navigateurs devront se reconnecter."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConfirmOpen(false)}>
              Annuler
            </Button>
            <Button variant="danger" loading={pending} onClick={revokeOthers}>
              Déconnecter
            </Button>
          </>
        }
      >
        {null}
      </Modal>
    </Card>
  );
}
