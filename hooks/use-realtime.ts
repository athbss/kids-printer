"use client";

import { useState, useRef, useCallback } from "react";

export type RealtimeEvent = {
  type: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  [key: string]: any;
};

type FunctionCallHandler = (
  name: string,
  args: Record<string, unknown>,
  callId: string
) => Promise<string>;

export function useRealtime(onFunctionCall: FunctionCallHandler) {
  const [isConnected, setIsConnected] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isCameraOn, setIsCameraOn] = useState(false);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoSenderRef = useRef<RTCRtpSender | null>(null);

  const muteMic = useCallback(() => {
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = false));
  }, []);

  const unmuteMic = useCallback(() => {
    streamRef.current?.getAudioTracks().forEach((t) => (t.enabled = true));
  }, []);

  const connect = useCallback(async () => {
    const tokenRes = await fetch("/api/session");
    const tokenData = await tokenRes.json();
    if (tokenData.error) throw new Error(tokenData.error);
    const ephemeralKey = tokenData.client_secret.value;

    const pc = new RTCPeerConnection();
    pcRef.current = pc;

    const audioEl = document.createElement("audio");
    audioEl.autoplay = true;
    audioRef.current = audioEl;
    pc.ontrack = (e) => {
      audioEl.srcObject = e.streams[0];
    };

    // Get audio + video
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: {
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 1 },
      },
    });
    streamRef.current = stream;

    // Add audio track
    pc.addTrack(stream.getAudioTracks()[0], stream);

    // Add video track
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      videoSenderRef.current = pc.addTrack(videoTrack, stream);
      setIsCameraOn(true);
    }

    const dc = pc.createDataChannel("oai-events");
    dcRef.current = dc;

    dc.addEventListener("open", () => {
      setIsConnected(true);
    });

    dc.addEventListener("close", () => {
      setIsConnected(false);
      setIsSpeaking(false);
      setIsCameraOn(false);
    });

    dc.addEventListener("message", async (e) => {
      const event: RealtimeEvent = JSON.parse(e.data);

      if (event.type === "response.audio.delta") {
        setIsSpeaking(true);
      }
      if (
        event.type === "response.audio.done" ||
        event.type === "response.done"
      ) {
        setIsSpeaking(false);
      }

      if (event.type === "response.output_item.done") {
        const item = event.item as {
          type: string;
          name: string;
          call_id: string;
          arguments: string;
        };
        if (item.type === "function_call") {
          const args = JSON.parse(item.arguments || "{}");
          const result = await onFunctionCall(item.name, args, item.call_id);

          dc.send(
            JSON.stringify({
              type: "conversation.item.create",
              item: {
                type: "function_call_output",
                call_id: item.call_id,
                output: result,
              },
            })
          );

          dc.send(JSON.stringify({ type: "response.create" }));
        }
      }
    });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);

    const sdpRes = await fetch(
      "https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview",
      {
        method: "POST",
        body: offer.sdp,
        headers: {
          Authorization: `Bearer ${ephemeralKey}`,
          "Content-Type": "application/sdp",
        },
      }
    );

    if (!sdpRes.ok) {
      throw new Error("Failed to connect to OpenAI Realtime API");
    }

    const answerSdp = await sdpRes.text();
    await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
  }, [onFunctionCall]);

  const toggleCamera = useCallback(() => {
    const videoTracks = streamRef.current?.getVideoTracks();
    if (videoTracks && videoTracks.length > 0) {
      const enabled = !videoTracks[0].enabled;
      videoTracks[0].enabled = enabled;
      setIsCameraOn(enabled);
    }
  }, []);

  const disconnect = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    videoSenderRef.current = null;
    dcRef.current?.close();
    pcRef.current?.close();
    pcRef.current = null;
    dcRef.current = null;
    setIsConnected(false);
    setIsSpeaking(false);
    setIsCameraOn(false);
  }, []);

  // Expose the stream so the UI can show a video preview
  const getVideoStream = useCallback(() => streamRef.current, []);

  return {
    isConnected,
    isSpeaking,
    isCameraOn,
    connect,
    disconnect,
    muteMic,
    unmuteMic,
    toggleCamera,
    getVideoStream,
  };
}
