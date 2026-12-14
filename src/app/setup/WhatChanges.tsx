"use client";

// A small "What does this change?" disclosure. Help arrives at the moment of the
// decision, not as an upfront lesson (FR-3 AC6 / design-guidelines: reduce overwhelm).
//
// Accessible pattern: a real <button> with aria-expanded + aria-controls pointing at
// the panel it toggles, so keyboard and screen-reader users get the state and the
// relationship. The panel's text stays short and plain.

import { useId, useState } from "react";
import { Box, Button, Collapse, Typography } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

export default function WhatChanges({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();

  return (
    <Box>
      <Button
        variant="text"
        size="small"
        startIcon={<InfoOutlinedIcon fontSize="small" />}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={panelId}
        sx={{ textTransform: "none", px: 0.5, minWidth: 0 }}
      >
        What does this change?
      </Button>
      <Collapse in={open} id={panelId}>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
          {children}
        </Typography>
      </Collapse>
    </Box>
  );
}
