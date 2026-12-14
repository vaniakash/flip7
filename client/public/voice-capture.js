// Average input samples at the device rate into 16 kHz, 40 ms speech packets.
// No microphone audio is routed to this processor's output.
class VoiceInput extends AudioWorkletProcessor {
  constructor({ processorOptions: { rate, samples } }) {
    super()
    this.rate = rate
    this.frame = new Int16Array(samples)
    this.index = this.phase = this.sum = this.count = this.tail = this.peak = 0
  }
  process(inputs) {
    const channel = inputs[0]?.[0]
    if (!channel) return true
    for (const input of channel) {
      this.sum += input
      this.count++
      this.phase += this.rate
      if (this.phase < sampleRate) continue
      this.phase -= sampleRate
      const value = Math.max(-1, Math.min(1, this.sum / this.count))
      this.sum = this.count = 0
      this.peak = Math.max(this.peak, Math.abs(value))
      this.frame[this.index++] = Math.round(value * 32767)
      if (this.index === this.frame.length) {
        if (this.peak > 0.004) this.tail = 10
        if (this.tail > 0) {
          this.port.postMessage(this.frame.buffer)
          this.tail--
        }
        this.peak = this.index = 0
      }
    }
    return true
  }
}
registerProcessor('voice-input', VoiceInput)
