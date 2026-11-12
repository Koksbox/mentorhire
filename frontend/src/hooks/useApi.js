import { useCallback, useEffect, useState } from "react";
import { api } from "../api";

export function useApi(path, { enabled = true, deps = [] } = {}) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(Boolean(enabled && path));

  const reload = useCallback(async () => {
    if (!path || !enabled) return null;
    setLoading(true);
    setError("");
    try {
      const res = await api(path);
      setData(res);
      return res;
    } catch (err) {
      setError(String(err.message || err));
      return null;
    } finally {
      setLoading(false);
    }
  }, [path, enabled]);

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, ...deps]);

  return { data, error, loading, reload, setData };
}

export function useToast() {
  const [msg, setMsg] = useState("");
  const flash = useCallback((text) => {
    setMsg(text);
    window.clearTimeout(useToast._t);
    useToast._t = window.setTimeout(() => setMsg(""), 4200);
  }, []);
  return { msg, flash, clear: () => setMsg("") };
}
