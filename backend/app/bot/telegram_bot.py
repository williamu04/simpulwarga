"""Telegram Citizen Early Warning Bot (python-telegram-bot v21)."""

import logging
from typing import Optional

from sqlalchemy import select
from telegram import InlineKeyboardButton, InlineKeyboardMarkup, KeyboardButton, ReplyKeyboardMarkup, Update
from telegram.ext import Application, CallbackQueryHandler, CommandHandler, ContextTypes, MessageHandler, filters

from app.core.config import get_settings
from app.db.models import Subscriber, Village
from app.db.session import AsyncSessionLocal
from app.services.alert_engine import get_effective_state
from app.services.spatial_service import find_nearest_safe_evacuation

logger = logging.getLogger(__name__)
_tg_app: Optional[Application] = None


async def cmd_start(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    keyboard = [
        [
            InlineKeyboardButton("Kab. Karanganyar (Jateng)", callback_data="reg:Karanganyar"),
            InlineKeyboardButton("Kab. Magetan (Jatim)", callback_data="reg:Magetan"),
        ]
    ]
    await update.message.reply_text(
        "Selamat datang di *SimpulWarga / SiagaLawu Bot*.\n"
        "Pilih kabupaten tempat tinggal Anda di lereng Gunung Lawu untuk berlangganan peringatan dini:",
        parse_mode="Markdown",
        reply_markup=InlineKeyboardMarkup(keyboard),
    )


async def handle_callback(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    query = update.callback_query
    await query.answer()
    data = query.data or ""

    async with AsyncSessionLocal() as session:
        if data.startswith("reg:"):
            regency = data.split(":", 1)[1]
            villages = (
                await session.execute(select(Village).where(Village.regency == regency).order_by(Village.name))
            ).scalars().all()
            buttons = [
                [InlineKeyboardButton(f"Desa {v.name} (Kec. {v.district})", callback_data=f"vil:{v.bps_code}")]
                for v in villages
            ]
            await query.edit_message_text(
                f"Pilih Desa di *Kabupaten {regency}*:",
                parse_mode="Markdown",
                reply_markup=InlineKeyboardMarkup(buttons),
            )
        elif data.startswith("vil:"):
            bps_code = data.split(":", 1)[1]
            village = (await session.execute(select(Village).where(Village.bps_code == bps_code))).scalar_one_or_none()
            if not village:
                await query.edit_message_text("Desa tidak ditemukan.")
                return

            chat_id = str(query.from_user.id)
            full_name = query.from_user.full_name or "Warga Lawu"
            existing = (
                await session.execute(
                    select(Subscriber).where(Subscriber.platform == "TG", Subscriber.chat_id == chat_id)
                )
            ).scalar_one_or_none()
            if existing:
                existing.village_id = village.id
                existing.full_name = full_name
                existing.is_active = True
            else:
                session.add(
                    Subscriber(
                        village_id=village.id,
                        platform="TG",
                        chat_id=chat_id,
                        full_name=full_name,
                        is_active=True,
                    )
                )
            await session.commit()
            await query.edit_message_text(
                f"Berhasil terdaftar di *Desa {village.name}, Kec. {village.district}, Kab. {village.regency}*.\n"
                "Gunakan perintah:\n"
                "• `/status` — Cek status resmi MAGMA Indonesia\n"
                "• `/rute` — Cari titik kumpul aman terdekat\n"
                "• `/edukasi` — Panduan Tas Siaga Bencana",
                parse_mode="Markdown",
            )


async def cmd_status(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    state = await get_effective_state()
    official = state["official"]
    prefix = "[MODE SIMULASI / LATIHAN]\n" if state["is_simulation_active"] else ""
    await update.message.reply_text(
        f"{prefix}*Status Gunung Lawu*\n"
        f"Status Resmi: {official.get('status_label')}\n"
        f"Rekomendasi: {official.get('recommendation')}\n\n"
        f"Sumber: MAGMA Indonesia, PVMBG\n"
        f"Pembaruan: {official.get('fetched_at')}\n"
        f"_Catatan: Aplikasi ini bukan kanal peringatan resmi PVMBG._",
        parse_mode="Markdown",
    )


async def cmd_rute(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    kb = ReplyKeyboardMarkup(
        [[KeyboardButton("Kirim Lokasi Saya Sekarang", request_location=True)]],
        resize_keyboard=True,
        one_time_keyboard=True,
    )
    await update.message.reply_text(
        "Silakan tekan tombol di bawah untuk membagikan lokasi GPS Anda dan menemukan Titik Kumpul Aman terdekat:",
        reply_markup=kb,
    )


async def handle_location(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    loc = update.message.location
    state = await get_effective_state()
    async with AsyncSessionLocal() as session:
        res = await find_nearest_safe_evacuation(session, loc.latitude, loc.longitude, state["effective_level"])
    pts = res.get("nearest_assembly_points", [])
    if not pts:
        await update.message.reply_text("Belum ditemukan titik kumpul aman dalam database.")
        return
    top = pts[0]
    await update.message.reply_text(
        f"*Titik Kumpul Aman Terdekat (Level {state['effective_level']})*\n"
        f"Lokasi: *{top['name']}* (Kab. {top['regency']})\n"
        f"Jarak: {top['distance_km']} km | Kapasitas: {top['capacity']} jiwa\n"
        f"Rute Google Maps: {top['google_maps_url']}\n"
        f"Rute OpenStreetMap: {top['osm_url']}",
        parse_mode="Markdown",
    )


async def cmd_edukasi(update: Update, context: ContextTypes.DEFAULT_TYPE) -> None:
    await update.message.reply_text(
        "*Checklist Tas Siaga Bencana Lereng Lawu:*\n"
        "1. Masker N95 / medis & kacamata pelindung abu\n"
        "2. Air minum minimal 3 liter/orang & makanan tahan lama\n"
        "3. KTP, KK, BPJS & uang tunai dalam plastik kedap air\n"
        "4. Kotak P3K, obat pribadi, senter, peluit, & powerbank\n"
        "5. Jaket hangat & jas hujan",
        parse_mode="Markdown",
    )


async def start_telegram_bot() -> None:
    global _tg_app
    settings = get_settings()
    if not settings.TELEGRAM_BOT_TOKEN:
        logger.info("TELEGRAM_BOT_TOKEN kosong; Bot Telegram berjalan dalam mode sandbox/webhook-ready.")
        return
    try:
        _tg_app = Application.builder().token(settings.TELEGRAM_BOT_TOKEN).build()
        _tg_app.add_handler(CommandHandler("start", cmd_start))
        _tg_app.add_handler(CommandHandler("status", cmd_status))
        _tg_app.add_handler(CommandHandler("rute", cmd_rute))
        _tg_app.add_handler(CommandHandler("edukasi", cmd_edukasi))
        _tg_app.add_handler(CallbackQueryHandler(handle_callback))
        _tg_app.add_handler(MessageHandler(filters.LOCATION, handle_location))
        await _tg_app.initialize()
        await _tg_app.start()
        if _tg_app.updater:
            await _tg_app.updater.start_polling(drop_pending_updates=True)
        logger.info("Telegram Bot SimpulWarga berhasil dijalankan.")
    except Exception as exc:
        logger.warning("Gagal menjalankan Telegram Bot polling: %s", exc)


async def stop_telegram_bot() -> None:
    global _tg_app
    if _tg_app is not None:
        try:
            if _tg_app.updater:
                await _tg_app.updater.stop()
            await _tg_app.stop()
            await _tg_app.shutdown()
        except Exception:
            pass
        _tg_app = None
