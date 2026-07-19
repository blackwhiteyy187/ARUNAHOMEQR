import React, { useState } from "react";
import { Worker } from "../types";
import { Cake, Sparkles, Gift, Clock, CalendarDays, Heart, Shield, CakeSlice } from "lucide-react";

interface BirthdayReminderProps {
  workers: Worker[];
}

export default function BirthdayReminder({ workers }: BirthdayReminderProps) {
  // Current date
  const today = new Date();
  const currentMonth = today.getMonth(); // 0-11
  const currentDate = today.getDate(); // 1-31

  // Helper to calculate days until next birthday
  const getBirthdayInfo = (birthDateStr: string) => {
    if (!birthDateStr) return { daysLeft: 999, isToday: false, formattedDate: "", birthDayNum: 0, birthMonthNum: 0 };
    
    const parts = birthDateStr.split("-");
    if (parts.length !== 3) return { daysLeft: 999, isToday: false, formattedDate: "", birthDayNum: 0, birthMonthNum: 0 };

    const bMonth = parseInt(parts[1], 10) - 1; // 0-indexed
    const bDay = parseInt(parts[2], 10);

    const bDateLocalStr = new Date(1970, bMonth, bDay).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long"
    });

    // Create birthday date in current year
    const nextBday = new Date(today.getFullYear(), bMonth, bDay);
    
    // If it already passed this year, check next year
    if (nextBday.getTime() < today.getTime() && 
        !(nextBday.getMonth() === currentMonth && nextBday.getDate() === currentDate)) {
      nextBday.setFullYear(today.getFullYear() + 1);
    }

    // Reset times to compare dates only
    const tCompare = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    const bCompare = new Date(nextBday.getFullYear(), nextBday.getMonth(), nextBday.getDate()).getTime();
    
    const diffTime = bCompare - tCompare;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    const isToday = currentMonth === bMonth && currentDate === bDay;

    return {
      daysLeft: isToday ? 0 : diffDays,
      isToday,
      formattedDate: bDateLocalStr,
      birthDayNum: bDay,
      birthMonthNum: bMonth
    };
  };

  // Combine both sources
  const allIndividuals = [
    ...workers.map(w => ({
      id: w.id,
      name: w.name,
      age: w.age,
      phone: w.phone,
      birthDate: w.birthDate,
      type: "Pengerja" as const
    }))
  ];

  // Group into birthdays with information inside a 30-day (1-month) window
  const birthdays = allIndividuals
    .map(p => {
      const info = getBirthdayInfo(p.birthDate);
      return {
        ...p,
        ...info
      };
    })
    // Filter to show ONLY today + next 30 days (exact 1 month recap)
    .filter(item => item.daysLeft !== 999 && item.daysLeft <= 30)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  const todayBirthdays = birthdays.filter(b => b.isToday);
  const upcomingBirthdays = birthdays.filter(b => b.daysLeft > 0 && b.daysLeft <= 30);

  const displayedToday = todayBirthdays;
  const displayedUpcoming = upcomingBirthdays;

  return (
    <div id="birthday-reminder-section" className="space-y-4">
      {/* Birthdays Today! */}
      {displayedToday.length > 0 && (
        <div id="birthdays-today-container" className="relative overflow-hidden bg-gradient-to-br from-orange-400 to-rose-500 text-white rounded-2xl p-4.5 shadow-xs border border-orange-300">
          <div className="absolute top-0 right-0 p-4 opacity-10">
            <Sparkles className="h-20 w-20" />
          </div>
          
          <div className="flex items-center gap-2 mb-3">
            <div className="p-1.5 bg-white/20 rounded-lg">
              <Cake className="h-5 w-5 text-white animate-bounce" />
            </div>
            <div>
              <span className="text-[9px] font-extrabold uppercase tracking-widest bg-white/30 px-2 py-0.5 rounded-full">
                HARI INI 🎉
              </span>
              <h3 className="font-bold text-sm leading-tight">Selamat Ulang Tahun!</h3>
            </div>
          </div>

          <div className="space-y-2">
            {displayedToday.map((item) => (
              <div id={`birthday-today-${item.id}`} key={item.id} className="flex items-center justify-between bg-white/10 backdrop-blur-xs rounded-xl p-3 border border-white/15">
                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-heavy text-white text-sm">{item.name}</span>
                    <span className={`text-[8px] font-extrabold px-1.5 py-0.5 rounded shrink-0 ${
                      item.type === "Pengerja" ? "bg-orange-600/60 text-white" : "bg-pink-600/60 text-white"
                    }`}>
                      {item.type}
                    </span>
                  </div>
                  <p className="text-[10px] text-orange-100 flex items-center gap-1 mt-0.5">
                    <Gift className="h-3 w-3" /> Genap {item.age} tahun hari ini
                  </p>
                </div>
                <span className="text-[10px] font-bold text-orange-200 bg-orange-950/40 px-2.5 py-1 rounded-lg">
                  {item.phone}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Upcoming Birthdays (Next 30 days - 1 Month Recap) */}
      {displayedUpcoming.length > 0 ? (
        <div id="birthdays-upcoming-container" className="bg-white border border-neutral-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3 pb-2 border-b border-neutral-100">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-orange-500" />
              <h3 className="font-bold text-slate-800 text-xs">Recap 1 Bulan ke Depan</h3>
            </div>
            <span className="text-[9px] font-extrabold text-slate-400 bg-neutral-100 px-2 py-0.5 rounded-md">
              Maks 30 Hari
            </span>
          </div>

          <div className="space-y-2.5 max-h-[280px] overflow-y-auto pr-1">
            {displayedUpcoming.map((item) => (
              <div id={`birthday-upcoming-${item.id}`} key={item.id} className="flex items-center gap-2.5 p-2 hover:bg-neutral-55 rounded-xl transition duration-150 border border-neutral-50 bg-neutral-50/40">
                <div className={`h-8.5 w-8.5 font-black flex items-center justify-center rounded-xl text-xs shrink-0 ${
                  item.type === "Pengerja" 
                    ? "bg-orange-50 text-orange-600 border border-orange-100" 
                    : "bg-pink-50 text-pink-600 border border-pink-100"
                }`}>
                  {item.type === "Pengerja" ? <Shield className="h-3.5 w-3.5" /> : <Heart className="h-3.5 w-3.5" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="font-bold text-slate-700 text-xs truncate leading-none">{item.name}</h4>
                    <span className={`text-[8px] font-extrabold px-1 py-0.2 rounded shrink-0 ${
                      item.type === "Pengerja" ? "bg-orange-100 text-orange-850" : "bg-pink-100 text-pink-850"
                    }`}>
                      {item.type}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 mt-1 leading-none">
                    {item.formattedDate} ({item.age} thn)
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="inline-block text-[9px] font-extrabold text-orange-600 bg-orange-50 border border-orange-100/50 px-2 py-0.5 rounded-full">
                    {item.daysLeft} hr lagi
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        displayedToday.length === 0 && (
          <div id="no-birthday-widget" className="bg-white border border-neutral-200 rounded-2xl p-6 text-center text-slate-500 shadow-xs">
            <CalendarDays className="h-9 w-9 text-neutral-300 mx-auto mb-2 stroke-[1.5]" />
            <p className="font-heavy text-slate-700 text-xs">Aman dari Lilin Lilinan</p>
            <p className="text-[10px] text-slate-450 mt-1">Tidak ada ulang tahun pengerja atau jemaat terdeteksi dalam 1 bulan ke depan.</p>
          </div>
        )
      )}
    </div>
  );
}
