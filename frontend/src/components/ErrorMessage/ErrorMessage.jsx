import { useState } from "react";
import { Snackbar } from "@material-ui/core";
import { useEvent } from "react-use";

import { useTranslation } from "react-i18next";

// Shows a message when utils/API reports a failed request.
function ErrorMessage() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  useEvent("requestFailed", () => setOpen(true));

  return (
    <Snackbar
      open={open}
      autoHideDuration={6000}
      onClose={() => setOpen(false)}
      anchorOrigin={{
        vertical: "top",
        horizontal: "center",
      }}
      message={t("requestFailed")}
    />
  );
}

export default ErrorMessage;
