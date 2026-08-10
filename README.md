# NetSim - Interactive Network Simulator & Google Ads Integration

A modern, interactive network topology simulator built with Next.js 16 (App Router), TypeScript, and Tailwind CSS.

---

## 🚀 Features

- **Interactive Topology Canvas**: Drag-and-drop network devices (Routers, Switches, Hubs, End Devices).
- **Cabling & Connections**: Connect network interfaces dynamically with different cable types.
- **Simulation Engine**: Test ping packets, view event lists, and inspect live CLI/log outputs.
- **Subnetting Tools**: Built-in subnet calculator and network configuration panel.
- **Google AdSense / Google Ads Integration**: Modular & responsive ad banner support.

---

## 📢 Google Ads Setup

This project includes integrated Google AdSense / Google Ads support (`adsbygoogle`).

### 1. Environment Configuration
Create or update `.env.local` in the root directory:

```env
NEXT_PUBLIC_GOOGLE_ADS_CLIENT_ID=ca-pub-7023262925771934
```

### 2. Google Ads Component Usage

Import and use the reusable `<GoogleAdBanner />` component anywhere in your app:

```tsx
import GoogleAdBanner from "@/components/GoogleAdBanner";

export default function Page() {
  return (
    <div>
      {/* Sidebar Ad Unit */}
      <GoogleAdBanner 
        adSlot="9662663753" 
        adFormat="auto"
        fullWidthResponsive={true} 
      />
    </div>
  );
}
```

### 3. Google Ads Component Props

| Prop | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `adSlot` | `string` | `"9662663753"` | Google Ads slot ID created in AdSense console |
| `adFormat` | `"auto" \| "fluid" \| "rectangle" \| "vertical" \| "horizontal"` | `"auto"` | Format of the ad unit |
| `fullWidthResponsive` | `boolean` | `true` | Enable full-width responsive ad sizes |
| `className` | `string` | `""` | Additional Tailwind CSS classes |
| `style` | `React.CSSProperties` | `{ display: "block", width: "100%", height: "90px" }` | Custom element styles |

---

## 🛠️ Development & Installation

First, install the dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to launch the simulator.

---

## 💡 Google AdSense Testing & Production Notes

1. **Local Development (`localhost`)**:
   - Google AdSense **does not serve live ad creatives on `localhost`** or unapproved domain names.
   - In development mode, the component renders a styled fallback placeholder showing your slot ID (`Google Ads Slot: 9662663753`).

2. **Going Live**:
   - Add your production domain name (e.g., `yourdomain.com`) to your [Google AdSense Account](https://adsense.google.com/).
   - Once your site is reviewed and approved by Google, live ads will automatically start rendering inside the `<GoogleAdBanner />` component.
   - Disable any local ad-blocker extensions when testing.
"# packetTracer" 
