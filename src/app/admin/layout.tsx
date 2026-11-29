import "../globals.css";

export const metadata = { title: "Admin | Black Rent Car", robots: { index: false, follow: false } };

export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uz" className="dark">
      <head>
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Montserrat:wght@600;700;800&display=swap" rel="stylesheet" />
        <link href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,400,0..1,0&icon_names=account_balance_wallet,add,add_photo_alternate,airline_seat_recline_normal,arrow_forward,arrow_outward,attach_file,badge,block,bolt,calendar_month,calendar_today,call,cancel,check,check_circle,chevron_left,chevron_right,close,delete,description,directions_car,edit,error,event_available,event_note,gavel,group,home,home_pin,id_card,insights,key,keyboard_return,local_gas_station,local_shipping,location_on,lock,logout,map,my_location,notifications_active,open_in_new,person,photo_camera,rate_review,receipt_long,reviews,schedule,search,search_off,sell,send,settings,speed,star,star_half,storefront,support_agent,task_alt,timer,today,touch_app,upload_file,verified_user,work,workspace_premium&display=block" rel="stylesheet" />
      </head>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
