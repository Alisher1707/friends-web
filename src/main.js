import "mapbox-gl/dist/mapbox-gl.css"
import "./main.css"
import mapboxgl from "mapbox-gl"
import * as turf from "@turf/turf"
import { io } from "socket.io-client"

mapboxgl.accessToken = "pk.eyJ1IjoibmFqaW1vdiIsImEiOiJjbWRmazhzdG0wZHVzMmlzOGdrNHFreWV6In0.ENVcoFkxKIqNeCEax2JoFg"

const joinButton = document.querySelector( ".joinButton" )

const map = new mapboxgl.Map( {
	container: "map",
	attributionControl: false,
	logoPosition: "bottom-right",
	zoom: 9,
	center: [ 69.2753, 41.3126 ],
	hash: true,
	minZoom: 1,
	maxZoom: 18,
	projection: "mercator",
} )

map.on( "load", async () => {

	console.clear()

	const server = io( "http://localhost:3000" ) // "https://friends-socket-server.onrender.com"
	
	// Welcome modal funksiyalari
	setupWelcomeModal( server )

	// Modal elements
	const modal = document.getElementById('joinModal')
	const closeBtn = document.querySelector('.close')
	const cancelBtn = document.getElementById('cancelBtn')
	const confirmBtn = document.getElementById('confirmBtn')
	const usernameInput = document.getElementById('usernameInput')
	const avatarInput = document.getElementById('avatarInput')
	const avatarPreview = document.getElementById('avatarPreview')

	// Show modal when join button clicked
	joinButton.onclick = () => {
		modal.style.display = 'block'
		usernameInput.focus()
	}

	// Close modal functions
	const closeModal = () => {
		modal.style.display = 'none'
		usernameInput.value = ''
		avatarInput.value = ''
		avatarPreview.classList.remove('show')
		avatarPreview.src = ''
	}

	closeBtn.onclick = closeModal
	cancelBtn.onclick = closeModal

	// Close modal when clicking outside
	window.onclick = (event) => {
		if (event.target === modal) {
			closeModal()
		}
	}

	// Avatar file upload functionality
	avatarInput.addEventListener('change', (event) => {
		const file = event.target.files[0]
		if (file && file.type.startsWith('image/')) {
			const reader = new FileReader()
			reader.onload = (e) => {
				avatarPreview.src = e.target.result
				avatarPreview.classList.add('show')
			}
			reader.readAsDataURL(file)
		} else {
			avatarPreview.classList.remove('show')
		}
	})

	// Confirm button functionality
	confirmBtn.onclick = () => {
		const username = usernameInput.value.trim()
		let avatar = avatarPreview.src

		if (!username) {
			usernameInput.focus()
			return
		}

		// Use default avatar if no file selected
		if (!avatar) {
			avatar = "https://www.kindpng.com/picc/m/22-223863_no-avatar-png-circle-transparent-png.png"
		}

		navigator.geolocation.getCurrentPosition(({ coords }) => {
			const coordinates = [
				coords.longitude + Math.random() * Math.random(),
				coords.latitude + Math.random() * Math.random(),
			]

			// Current user ma'lumotlarini saqlash
			currentUser = {
				username: username,
				avatar: avatar,
				coordinates: coordinates,
			}

			server.emit("new_user", currentUser)

			closeModal()
		})
	}

	// Enter key support
	usernameInput.addEventListener('keypress', (e) => {
		if (e.key === 'Enter') {
			avatarInput.click()
		}
	})
} )

let currentAlertTimeout = null
let usersList = []
let currentUser = null // Joriy foydalanuvchi ma'lumotlari

function addUserToSidebar( geoJSONFeature, isCurrentUser = false ) {
	const usersContainer = document.getElementById( "usersContainer" )
	
	// Duplicate check va DOM da ham mavjudligini tekshirish
	const existingUser = usersList.find( user => user.properties.username === geoJSONFeature.properties.username )
	const existingDOMElement = usersContainer.querySelector(`[data-username="${geoJSONFeature.properties.username}"]`)
	
	if ( existingUser || existingDOMElement ) return
	
	usersList.push( geoJSONFeature )
	
	const userItem = document.createElement( "div" )
	userItem.className = isCurrentUser ? "user-item current-user" : "user-item"
	userItem.style.cursor = "pointer"
	userItem.setAttribute("data-username", geoJSONFeature.properties.username)
	
	const avatar = document.createElement( "div" )
	avatar.className = "user-avatar"
	avatar.style.backgroundImage = `url(${geoJSONFeature.properties.avatar})`
	
	const userName = document.createElement( "div" )
	userName.className = "user-name"
	userName.textContent = geoJSONFeature.properties.username
	
	// Current user uchun "Siz" yozuvi qo'shish
	if ( isCurrentUser ) {
		const youLabel = document.createElement( "span" )
		youLabel.className = "you-label"
		youLabel.textContent = " (Siz)"
		userName.appendChild( youLabel )
	}
	
	// Click handler qo'shish
	userItem.onclick = () => {
		showUserInfoModal( geoJSONFeature )
	}
	
	// Hover effect qo'shish
	userItem.addEventListener('mouseenter', () => {
		userItem.style.transform = 'scale(1.02)'
		userItem.style.transition = 'all 0.2s ease'
	})
	
	userItem.addEventListener('mouseleave', () => {
		userItem.style.transform = 'scale(1)'
	})
	
	userItem.appendChild( avatar )
	userItem.appendChild( userName )
	
	if ( isCurrentUser ) {
		// Current user ni eng yuqoriga qo'yish
		usersContainer.insertBefore( userItem, usersContainer.firstChild )
	} else {
		// Boshqa userlarni current user dan keyin qo'yish
		const currentUserElement = usersContainer.querySelector('.current-user')
		if ( currentUserElement ) {
			usersContainer.insertBefore( userItem, currentUserElement.nextSibling )
		} else {
			usersContainer.insertBefore( userItem, usersContainer.firstChild )
		}
	}
}

function showUserJoinAlert( username, geoJSONFeature, isCurrentUser = false ) {
	// Darhol ro'yxatga qo'shish (alert ko'rsatishdan oldin)
	addUserToSidebar( geoJSONFeature, isCurrentUser )
	
	const existingAlert = document.querySelector( ".user-join-alert" )

	if ( existingAlert ) {
		document.body.removeChild( existingAlert )
	}
	
	if ( currentAlertTimeout ) {
		clearTimeout( currentAlertTimeout )
	}
	
	const alertDiv = document.createElement( "div" )

	alertDiv.className = "user-join-alert"
	alertDiv.textContent = `${username} qo'shildi`
	
	document.body.appendChild( alertDiv )
	
	setTimeout( () => {
		
		alertDiv.classList.add( "show" )
	}, 100 )
	
	currentAlertTimeout = setTimeout( () => {
		alertDiv.classList.remove( "show" )
		
		setTimeout( () => {

			if ( document.body.contains( alertDiv ) ) {
				document.body.removeChild( alertDiv )
			}
		}, 400 )
	}, 2000 )
}

function addNewUser( geoJSONFeature, map ) {

	const el = document.createElement( "div" )
	el.className = "user"
	el.style.backgroundImage = `url(${ geoJSONFeature.properties.avatar })`

	el.onclick = () => {

		showUserInfoModal( geoJSONFeature )
	}

	const marker = new mapboxgl.Marker( el )
	marker.setLngLat( geoJSONFeature.geometry.coordinates )
	marker.addTo( map )
}

function showUserInfoModal( geoJSONFeature ) {
	const modal = document.getElementById('userInfoModal')
	const avatar = document.getElementById('userInfoAvatar')
	const name = document.getElementById('userInfoName')
	const lng = document.getElementById('userInfoLng')
	const lat = document.getElementById('userInfoLat')
	
	// Ma'lumotlarni to'ldirish
	avatar.src = geoJSONFeature.properties.avatar
	name.textContent = geoJSONFeature.properties.username
	lng.textContent = geoJSONFeature.geometry.coordinates[0].toFixed(6)
	lat.textContent = geoJSONFeature.geometry.coordinates[1].toFixed(6)
	
	// Modalni ko'rsatish
	modal.style.display = 'block'
	
	// Modal yopish funksiyalari
	const closeBtn = document.getElementById('userInfoClose')
	const closeButton = document.getElementById('closeUserInfoBtn')
	
	const closeModal = () => {
		modal.style.display = 'none'
	}
	
	closeBtn.onclick = closeModal
	closeButton.onclick = closeModal
	
	// Tashqariga bosganda yopish
	window.onclick = (event) => {
		if (event.target === modal) {
			closeModal()
		}
	}
}

function setupWelcomeModal( server ) {
	const welcomeModal = document.getElementById('welcomeModal')
	const userCountEl = document.getElementById('userCount')
	const welcomeClose = document.getElementById('welcomeClose')
	const welcomeLaterBtn = document.getElementById('welcomeLaterBtn')
	const welcomeJoinBtn = document.getElementById('welcomeJoinBtn')
	const joinButton = document.querySelector('.joinButton')
	
	// User count ni yangilash
	function updateUserCount(count) {
		let displayCount = 0
		if (count !== undefined) {
			displayCount = count
		} else {
			// Actual DOM elementlar sonini hisoblash
			const userElements = document.querySelectorAll('#usersContainer .user-item')
			displayCount = userElements.length
		}
		
		userCountEl.textContent = displayCount
		
		// Animatsiya qo'shish
		userCountEl.style.transform = 'scale(1.2)'
		userCountEl.style.transition = 'transform 0.2s ease'
		setTimeout(() => {
			userCountEl.style.transform = 'scale(1)'
		}, 200)
	}
	
	// Boshlang'ich count (0)
	updateUserCount(0)
	
	// Server dan existing users kelganda
	server.on('existing_users', (geoJSON) => {
		if ( geoJSON.type === "FeatureCollection" ) {
			// Mavjud userlarni qo'shish
			for ( const geoJSONFeature of geoJSON.features ) {
				addNewUser( geoJSONFeature, map )
				showUserJoinAlert( geoJSONFeature.properties.username, geoJSONFeature, false )
			}

			if ( geoJSON.features.length > 0 ) {
				const bbox = turf.bbox( geoJSON )
				map.fitBounds( bbox, {
					padding: 200,
					duration: 1_000,
					essential: true,
				} )
			}
			
			// Existing userlar soni
			updateUserCount(geoJSON.features.length)
		}
	})

	// Server dan yangi user kelganda count yangilash
	server.on('new_user', (geoJSON) => {
		// Avvalgi logika
		if ( geoJSON.type === "Feature" ) {
			addNewUser( geoJSON, map )
			
			// Agar bu current user bo'lsa, uni alohida ko'rsatish
			const isCurrentUser = currentUser && geoJSON.properties.username === currentUser.username
			showUserJoinAlert( geoJSON.properties.username, geoJSON, isCurrentUser )
			
			// Yangi user qo'shildi, countni yangilash
			updateUserCount()
		}
		else if ( geoJSON.type === "FeatureCollection" ) {
			// Bu current user o'zi join qilganda serverdan keladi
			// Avval current user ni qo'shish
			if ( currentUser ) {
				const currentUserFeature = geoJSON.features.find( f => f.properties.username === currentUser.username )
				if ( currentUserFeature ) {
					addNewUser( currentUserFeature, map )
					showUserJoinAlert( currentUserFeature.properties.username, currentUserFeature, true )
				}
			}
			
			// Keyin qolgan userlarni qo'shish
			for ( const geoJSONFeature of geoJSON.features ) {
				if ( !currentUser || geoJSONFeature.properties.username !== currentUser.username ) {
					addNewUser( geoJSONFeature, map )
					showUserJoinAlert( geoJSONFeature.properties.username, geoJSONFeature, false )
				}
			}

			if ( geoJSON.features.length > 0 ) {
				const bbox = turf.bbox( geoJSON )
				map.fitBounds( bbox, {
					padding: 200,
					duration: 1_000,
					essential: true,
				} )
			}
			
			// FeatureCollection dagi barcha userlar soni
			updateUserCount(geoJSON.features.length)
		}
	})
	
	// Modal yopish funksiyalari
	const closeWelcomeModal = () => {
		welcomeModal.style.display = 'none'
	}
	
	welcomeClose.onclick = closeWelcomeModal
	welcomeLaterBtn.onclick = closeWelcomeModal
	
	// Please Join tugmasi
	welcomeJoinBtn.onclick = () => {
		closeWelcomeModal()
		// Join modal ochish
		joinButton.click()
	}
	
	// Tashqariga bosganda yopish
	welcomeModal.onclick = (event) => {
		if (event.target === welcomeModal) {
			closeWelcomeModal()
		}
	}
}
